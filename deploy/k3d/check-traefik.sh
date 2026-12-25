#!/usr/bin/env bash
# Proves that Traefik with our settings (deploy/traefik/) lets in only callers that show CloudFront's
# certificate, under every name, and doesn't believe a visitor's own claims (docs/infra/security.md
# "Network"). Run after deploy/k3d/up.sh. A throwaway signer replaces CloudFront's, whose key nobody
# has. Everything is put back at the end.
set -euo pipefail

TAG=${TAG:-$(kubectl get deploy api --namespace prod --output jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)}
work=$(mktemp -d)
port=18443
failures=0
forward=
# Where `ask` leaves the answer's text.
body=$work/body

close_tunnel() {
  [ -n "$forward" ] || return 0
  kill "$forward" 2>/dev/null || true
  wait "$forward" 2>/dev/null || true
  pkill -f "port-forward --namespace kube-system .* $port:8443" || true
}

cleanup() {
  close_tunnel
  [ ! -f "$work/ingress.json" ] || kubectl apply --filename "$work/ingress.json" >/dev/null
  kubectl delete --kustomize deploy/traefik --ignore-not-found --wait=false >/dev/null
  kubectl delete tlsoption/default --namespace prod --ignore-not-found >/dev/null
  kubectl delete ingressroute/echo pod/echo service/echo --namespace default --ignore-not-found --now >/dev/null
  rm -rf "$work"
}
trap cleanup EXIT

# certificate <signer> <name>: a signer, and a client certificate it signed.
certificate() {
  openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj "/CN=$1" \
    -keyout "$work/$1.key" -out "$work/$1.crt" 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -subj "/CN=$2" -keyout "$work/$2.key" -out "$work/$2.csr" 2>/dev/null
  openssl x509 -req -days 1 -in "$work/$2.csr" -CA "$work/$1.crt" -CAkey "$work/$1.key" \
    -CAcreateserial -extfile <(echo 'extendedKeyUsage=clientAuth') -out "$work/$2.crt" 2>/dev/null
}

# ask <name> <path> [curl options]: the status Traefik answers with, or "refused" when it ends the
# connection. A dead tunnel can look the same, so each group also has a caller that must get in.
ask() {
  local name=$1 path=$2 status code=0
  shift 2

  for _ in $(seq 50); do nc -z 127.0.0.1 "$port" 2>/dev/null && break || sleep 0.1; done
  status=$(curl --silent --insecure --max-time 5 --output "$body" --write-out '%{http_code}' \
    --resolve "$name:$port:127.0.0.1" "$@" "https://$name:$port$path") || code=$?

  case $code in
    0) echo "$status" ;;
    35 | 56) echo refused ;;
    *) echo "unreachable (curl $code)" ;;
  esac
}

expect() {
  if [ "$3" = "$2" ]; then echo "  ✓ $1: $3"; else
    echo "  ✗ $1: should be $2, got $3"
    failures=$((failures + 1))
  fi
}

# A tunnel to the one Traefik that stays: during a restart the old pod is there too.
connect() {
  close_tunnel
  kubectl rollout status deployment/traefik --namespace kube-system --timeout=120s >/dev/null

  local pods
  for _ in $(seq 60); do
    pods=$(kubectl get pods --namespace kube-system --selector app.kubernetes.io/name=traefik --output name)
    [ "$(wc -l <<<"$pods")" -eq 1 ] && break
    sleep 1
  done

  # kubectl ends the tunnel at every refused connection: open it again each time.
  while true; do
    kubectl port-forward --namespace kube-system "$pods" "$port:8443" >/dev/null 2>&1 || true
  done &
  forward=$!
}

certificate signer cloudfront
certificate other-signer someone-else
ours=(--cert "$work/cloudfront.crt" --key "$work/cloudfront.key")
theirs=(--cert "$work/someone-else.crt" --key "$work/someone-else.key")

echo "The real signer's file:"
# During a renewal the file holds two: the newest is last.
awk '/BEGIN CERTIFICATE/ { pem = "" } { pem = pem $0 "\n" } END { printf "%s", pem }' \
  deploy/traefik/origin-client-ca.crt >"$work/newest-signer.crt"
openssl x509 -in "$work/newest-signer.crt" -noout -checkend $((60 * 24 * 3600)) >/dev/null &&
  signer=valid || signer="missing, or ends within 60 days"
expect "can be read, and isn't about to end" valid "$signer"

kubectl kustomize deploy/traefik >"$work/traefik.yaml"
kubectl apply --server-side --force-conflicts --filename "$work/traefik.yaml" >/dev/null
kubectl create secret generic cloudfront-signer --namespace kube-system --dry-run=client --output yaml \
  --from-file=ca.crt="$work/signer.crt" | kubectl apply --server-side --force-conflicts --filename - >/dev/null

# k3s installs Traefik again with the new settings.
for _ in $(seq 60); do
  kubectl get deployment traefik --namespace kube-system --output yaml | grep -q strictTLSOptions=true && break
  sleep 1
done
connect

for name in origin.samepins.com samepins.com anything.example; do
  echo "$name:"
  expect "without a certificate, refused" refused "$(ask "$name" /)"
  expect "someone else's certificate, refused" refused "$(ask "$name" / "${theirs[@]}")"
  expect "CloudFront's certificate, a page" 200 "$(ask "$name" / "${ours[@]}")"
done

echo "Port 80:"
expect "only 443 is open" 443 "$(kubectl get service traefik --namespace kube-system --output jsonpath='{.spec.ports[*].port}')"
expect "no other door inside the cluster" 0 \
  "$(kubectl get deployment traefik --namespace kube-system --output yaml | grep -cF 'entryPoints.web.' || true)"

echo "Looser settings, added in another namespace:"
kubectl apply --filename - >/dev/null <<YAML
apiVersion: traefik.io/v1alpha1
kind: TLSOption
metadata: { name: default, namespace: prod }
spec: { clientAuth: { clientAuthType: NoClientCert } }
YAML
sleep 3
expect "change nothing without a certificate" refused "$(ask samepins.com /)"
expect "nor with CloudFront's" 200 "$(ask samepins.com / "${ours[@]}")"

echo "What a visitor claims:"
kubectl run echo --namespace default --image "samepins/api:$TAG" --image-pull-policy=IfNotPresent --port 8080 --expose \
  --command -- node -e 'require("http").createServer((q, r) => r.end(JSON.stringify(q.headers))).listen(8080)' >/dev/null
kubectl apply --filename - >/dev/null <<YAML
apiVersion: traefik.io/v1alpha1
kind: IngressRoute
metadata: { name: echo, namespace: default }
spec:
  entryPoints: [websecure]
  routes: [{ kind: Rule, match: Path(\`/echo\`), priority: 1000, services: [{ name: echo, port: 8080 }] }]
YAML
kubectl wait pod/echo --namespace default --for=condition=Ready --timeout=60s >/dev/null
sleep 3
ask samepins.com /echo "${ours[@]}" --header 'X-Forwarded-For: 6.6.6.6, 203.0.113.7' \
  --header 'X-Forwarded-Host: evil.example' --header 'X-Forwarded-Proto: http' --header 'X-Real-Ip: 6.6.6.6' >/dev/null
header() { jq --raw-output --arg name "$1" '.[$name] // "none"' "$body"; }
expect "the address CloudFront wrote is passed on" "6.6.6.6, 203.0.113.7" "$(header x-forwarded-for | cut -d, -f1,2)"
expect "a fake host is dropped" none "$(header x-forwarded-host)"
expect "a fake protocol is corrected" https "$(header x-forwarded-proto)"
expect "a fake real address is dropped" none "$(header x-real-ip)"

echo "No app:"
kubectl get ingress samepins --namespace prod --output json |
  jq 'del(.metadata.resourceVersion, .metadata.uid, .status)' >"$work/ingress.json"
kubectl delete --filename "$work/ingress.json" >/dev/null
sleep 3
expect "a page gives 503, for \"back soon\"" 503 "$(ask origin.samepins.com /guides/x "${ours[@]}")"
expect "the API too" 503 "$(ask samepins.com /api/health "${ours[@]}")"

echo "The signer's file is missing:"
kubectl get secret cloudfront-signer --namespace kube-system --output json |
  jq '{apiVersion, kind, type, data, metadata: {name: .metadata.name, namespace: .metadata.namespace}}' >"$work/signer.json"
kubectl delete secret cloudfront-signer --namespace kube-system >/dev/null
kubectl rollout restart deployment/traefik --namespace kube-system >/dev/null
connect
expect "closed to everyone, not open" refused "$(ask samepins.com /)"
expect "even to CloudFront" refused "$(ask samepins.com / "${ours[@]}")"
kubectl apply --filename "$work/ingress.json" >/dev/null
kubectl apply --filename "$work/signer.json" >/dev/null
sleep 3
expect "open to CloudFront again once it is back" 200 "$(ask samepins.com / "${ours[@]}")"

if ((failures)); then exit 1; fi
