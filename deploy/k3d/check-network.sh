#!/usr/bin/env bash
# Proves that prod's network is closed (docs/infra/security.md "Kubernetes"): only web and the
# ingress reach the API, only the API, its jobs and the backup reach Postgres, only they and the Jobs
# after a release go out, and weak pods are refused. Run after deploy/k3d/up.sh (CI: the job `k3d (platform)`). The smoke test covers what must work.
set -euo pipefail

NAMESPACE=prod
TAG=${TAG:-$(kubectl get deploy api -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# Node prints "open" or the error code for each host:port. It waits 5 s first: k3s admits a new
# pod into the policies about a second after it starts, which would look like a block.
PROBE='const net = require("net");
const check = (target) => new Promise((done) => {
  const [host, port] = target.split(":");
  const socket = net.connect(Number(port), host);
  const end = (result) => { socket.destroy(); done(`${target}=${result}`); };
  socket.setTimeout(3000, () => end("timeout"));
  socket.on("connect", () => end("open"));
  socket.on("error", (error) => end(error.code));
});
setTimeout(async () => {
  for (const line of await Promise.all(process.argv.slice(1).map(check))) console.log(line);
}, 5000);'

CLUSTER_API=kubernetes.default.svc.cluster.local:443
INTERNET=1.1.1.1:443
# Only a connection is opened, nothing is sent.
SENTRY=34.160.81.0:443
POSTGRES=postgres.prod.svc.cluster.local:5432
API=api.prod.svc.cluster.local:3000
WEB=web.prod.svc.cluster.local:4173

failures=0

# Blocked means refused or no answer. An unknown name (a DNS problem) proves nothing, so it fails.
expect() {
  local results=$1 target=$2 want=$3 got
  got=$(grep "^$target=" "$work/$results" | cut -d= -f2)
  if [[ ($want == open && $got == open) || ($want == blocked && $got =~ ^(timeout|ECONNREFUSED)$) ]]; then
    echo "  ✓ $4: $target $want"
  else
    echo "  ✗ $4: $target should be $want, got '${got:-nothing}'"
    failures=$((failures + 1))
  fi
}

# stranger <namespace> [label] [name]: a pod without our labels, like anything that gets into the
# cluster; or with one, to stand in for a Job that isn't running now.
stranger() {
  kubectl run "network-check${3:+-$3}" --namespace "$1" ${2:+--labels "$2"} --rm -i --restart=Never --quiet \
    --image "samepins/api:$TAG" --image-pull-policy=IfNotPresent --overrides '{"spec":{
      "securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},
      "containers":[{"name":"network-check'"${3:+-$3}"'","image":"samepins/api:'"$TAG"'","command":["node","-e",'"$(node -p "JSON.stringify(process.argv[1])" "$PROBE")"',
        "'"$CLUSTER_API"'","'"$INTERNET"'","'"$POSTGRES"'","'"$API"'","'"$WEB"'"],
        "securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}' >"$work/${3:-$1}"
}

# ours <app>: the same questions, from one of our own pods.
ours() {
  kubectl exec --namespace "$NAMESPACE" "deploy/$1" -- \
    node -e "$PROBE" "$CLUSTER_API" "$INTERNET" "$SENTRY" "$POSTGRES" "$API" "$WEB" >"$work/$1"
}

stranger default & stranger prod & ours web & ours api &
for job in smoke-test cdn-invalidation; do stranger prod "app.kubernetes.io/name=$job" "$job" & done
wait

echo "A stranger outside prod, free to try anything:"
expect default "$CLUSTER_API" open "control, the network works"
expect default "$POSTGRES" blocked "only our own pods reach Postgres"
expect default "$API" blocked "only web and the ingress reach the API"
expect default "$WEB" blocked "only the ingress reaches web"

echo "A stranger inside prod:"
for target in "$CLUSTER_API" "$INTERNET" "$POSTGRES" "$API" "$WEB"; do
  expect prod "$target" blocked "nothing is open by default"
done

echo "The web pod:"
expect web "$API" open "web reaches the API"
expect web "$POSTGRES" blocked "web never reaches Postgres"
expect web "$SENTRY" open "web reports its errors"
expect web "$INTERNET" blocked "web goes nowhere else"
expect web "$CLUSTER_API" blocked "web never reaches the cluster's controls"

echo "The API pod:"
expect api "$POSTGRES" open "the API reaches Postgres"
expect api "$INTERNET" open "the API calls AWS, Stripe…"
expect api "$CLUSTER_API" blocked "the API never reaches the cluster's controls"

for job in smoke-test cdn-invalidation; do
  echo "The Job $job, after a release:"
  expect "$job" "$INTERNET" open "it goes out"
  for target in "$CLUSTER_API" "$POSTGRES" "$API" "$WEB"; do
    expect "$job" "$target" blocked "and nowhere else"
  done
done

echo "The Postgres pod:"
# It has no Node, so bash opens the connection. The same line reaches Postgres itself, as a control.
reach='timeout 3 bash -c "</dev/tcp/$1/$2" 2>/dev/null && echo open || echo blocked'
for target in "127.0.0.1 5432 open" "1.1.1.1 443 blocked"; do
  read -r host port want <<<"$target"
  got=$(kubectl exec --namespace "$NAMESPACE" postgres-0 -- bash -c "$reach" _ "$host" "$port")
  if [ "$got" = "$want" ]; then echo "  ✓ calls nobody but itself: $host:$port $got"; else
    echo "  ✗ calls nobody but itself: $host:$port should be $want, got $got"
    failures=$((failures + 1))
  fi
done

echo "Weak pods:"
if refusal=$(kubectl run weak-pod --namespace "$NAMESPACE" --image busybox --dry-run=server 2>&1); then
  echo "  ✗ prod accepted a pod that may run as root"
  failures=$((failures + 1))
elif [[ $refusal == *'violates PodSecurity "restricted'* ]]; then
  echo "  ✓ prod refuses a pod that may run as root"
else
  echo "  ✗ refused for another reason: $refusal"
  failures=$((failures + 1))
fi

if ((failures)); then exit 1; fi
