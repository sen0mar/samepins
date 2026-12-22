#!/usr/bin/env bash
# Proves the NetworkPolicies block what they must (docs/infra/security.md "Kubernetes": web → API,
# only API → Postgres). Run after deploy/k3d/up.sh (CI: the k3d job). The smoke test covers what
# must work; this covers what must not.
set -euo pipefail

NAMESPACE=samepins
TAG=${TAG:-$(kubectl get deploy api -n "$NAMESPACE" -o jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)}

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
  for (const target of process.argv.slice(1)) console.log(await check(target));
}, 5000);'

failures=0

expect() {
  local results=$1 target=$2 want=$3 got
  got=$(grep "^$target=" <<<"$results" | cut -d= -f2)
  if [[ ($want == open && $got == open) || ($want == blocked && $got != open && -n $got) ]]; then
    echo "  ✓ $4: $target $want"
  else
    echo "  ✗ $4: $target should be $want, got '${got:-nothing}'"
    failures=$((failures + 1))
  fi
}

echo "A pod with no labels (anything that gets into the cluster):"
stranger=$(kubectl run network-check --namespace "$NAMESPACE" --rm -i --restart=Never --quiet \
  --image "samepins/api:$TAG" --image-pull-policy=IfNotPresent --overrides '{"spec":{
    "securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},
    "containers":[{"name":"network-check","image":"samepins/api:'"$TAG"'","command":["node","-e",'"$(node -p "JSON.stringify(process.argv[1])" "$PROBE")"',
      "kubernetes.default:443","postgres:5432","api:3000","web:4173"],
      "securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}')
expect "$stranger" kubernetes.default:443 open "control, the network works"
expect "$stranger" postgres:5432 blocked "only the API reaches Postgres"
expect "$stranger" api:3000 blocked "only web and the ingress reach the API"
expect "$stranger" web:4173 blocked "only the ingress reaches web"

echo "The web pod:"
web=$(kubectl exec --namespace "$NAMESPACE" deploy/web -- node -e "$PROBE" api:3000 postgres:5432)
expect "$web" api:3000 open "web reaches the API"
expect "$web" postgres:5432 blocked "web never reaches Postgres"

if ((failures)); then exit 1; fi
