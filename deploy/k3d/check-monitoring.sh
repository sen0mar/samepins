#!/usr/bin/env bash
# Runs Alloy (deploy/monitoring/) in the throwaway cluster and proves: the server's numbers and the
# logs arrive, private data is taken out before it leaves, and Alloy can do nothing else in the
# cluster. Run after deploy/k3d/check-charts.sh.
set -euo pipefail

NAMESPACE=prod
TAG=${TAG:-$(kubectl get deploy api --namespace "$NAMESPACE" --output jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)}
MAX_SERIES=1000 # of the 10,000 that are free
failures=0

ok() { echo "  ✓ $1"; }
wrong() { echo "  ✗ $1"; failures=$((failures + 1)); }
expect() { if [ "$3" = "$2" ]; then ok "$1: $3"; else wrong "$1: should be $2, got '$3'"; fi; }

cleanup() {
  kubectl delete --ignore-not-found --wait=false --kustomize deploy/k3d/monitoring >/dev/null
  kubectl delete --ignore-not-found --wait=false secret/grafana pod/private-data pod/crash --namespace "$NAMESPACE" >/dev/null
}
trap cleanup EXIT

receiver() { kubectl get --raw "/api/v1/namespaces/monitoring-check/services/receivers:$1/proxy$2"; }
encode() { jq -rn --arg text "$1" '$text | @uri'; }
metric() { receiver 9090 "/api/v1/query?query=$(encode "$1")" | jq --raw-output '.data.result[0].value[1] // empty'; }
logs() { receiver 3100 "/loki/api/v1/query_range?since=24h&limit=1000&query=$(encode "$1")" | jq --raw-output '.data.result[].values[][1]'; }

# answer <metrics|logs> <query>: the value, or "none" when nothing matches, or "refused".
answer() {
  local port=9090 path=/api/v1/query
  if [ "$1" = logs ]; then port=3100 path=/loki/api/v1/query; fi
  receiver "$port" "$path?query=$(encode "$2")" 2>/dev/null |
    jq --raw-output '.data.result | if length == 0 then "none" else .[0].value[1] end' 2>/dev/null || echo refused
}

# wait_for <command...>: until it prints something, two minutes at most.
wait_for() {
  local answer before=$SECONDS
  until answer=$("$@" 2>/dev/null) && [ -n "$answer" ] || ((SECONDS - before > 120)); do sleep 3; done
  echo "$answer"
}

# What an earlier run left may still be disappearing.
kubectl delete --ignore-not-found --grace-period=1 pod/private-data pod/crash --namespace "$NAMESPACE" >/dev/null
kubectl delete --ignore-not-found namespace/monitoring-check >/dev/null

kubectl create secret generic grafana --namespace "$NAMESPACE" --from-literal=token=none \
  --dry-run=client --output yaml | kubectl apply --filename - >/dev/null
kubectl apply --server-side --force-conflicts --kustomize deploy/k3d/monitoring >/dev/null

# run_pod <name> <script>
run_pod() {
  kubectl run "$1" --namespace "$NAMESPACE" --image "samepins/api:$TAG" --image-pull-policy=IfNotPresent \
    --overrides '{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":1000,"seccompProfile":{"type":"RuntimeDefault"}},
      "containers":[{"name":"'"$1"'","image":"samepins/api:'"$TAG"'","imagePullPolicy":"IfNotPresent",
        "command":["node","-e",'"$(jq -n --arg script "$2" '$script')"'],
        "securityContext":{"allowPrivilegeEscalation":false,"capabilities":{"drop":["ALL"]}}}]}}' >/dev/null
}
# One writes what must never leave (made up), the other can't start.
run_pod private-data "$(cat deploy/k3d/private-data.mjs)"
run_pod crash 'process.exit(1)'

kubectl wait pod/receivers --namespace monitoring-check --for=condition=Ready --timeout=180s >/dev/null
if ! kubectl rollout status deployment/alloy --namespace "$NAMESPACE" --timeout=180s >/dev/null; then
  kubectl describe pod --namespace "$NAMESPACE" --selector app.kubernetes.io/name=alloy | tail -20
  kubectl logs deployment/alloy --namespace "$NAMESPACE" --tail 30
  exit 1
fi

echo "The numbers arrive:"
for query in node_memory_MemAvailable_bytes node_pressure_memory_waiting_seconds_total node_load1 \
  'container_memory_working_set_bytes{namespace="prod",container="postgres"}' \
  'container_start_time_seconds{namespace="prod",container="postgres"}'; do
  if [ -n "$(wait_for metric "$query")" ]; then ok "$query"; else wrong "$query: nothing arrived"; fi
done
# Alloy keeps the kinds of disk an AWS server has. A CI machine may have none of them.
node=$(kubectl get nodes --output jsonpath='{.items[0].metadata.name}')
disks=$(kubectl get --raw "/api/v1/nodes/$node/proxy/metrics/cadvisor" | grep -cE '^container_fs_limit_bytes\{.*device="/dev/(nvme|vd|sd|xvd).*,id="/",' || true)
if ((disks)); then expect "all $disks disks" "$disks" "$(wait_for metric 'count(container_fs_limit_bytes)')"; else echo "  - this machine has no disk like the server's"; fi
expect "cert-manager answers" 1 "$(wait_for metric 'up{job="cert-manager"}')"

# Each is read once a minute, at its own moment: the last one may take that long.
wait_for metric 'count(up == 1) == 4' >/dev/null
expect "each source answers" "cert-manager disks integrations/unix kubelet" "$(receiver 9090 '/api/v1/query?query=up==1' | jq --raw-output '[.data.result[].metric.job] | unique | join(" ")')"
expect "no number comes twice" none "$(answer metrics 'count(count by (__name__, namespace, pod, container, device) ({__name__=~"container_.+"}) > 1)')"
expect "a healthy pod has one start time" 0 "$(metric 'changes(container_start_time_seconds{container="postgres"}[10m])')"

series=$(metric 'count({__name__=~".+"})')
if ((series < MAX_SERIES)); then ok "few enough: $series series"; else wrong "$series series, more than $MAX_SERIES"; fi

echo "The logs arrive, without private data:"
arrived=$(wait_for logs '{namespace="prod",pod="private-data"} |= "last line"')
if [ -n "$arrived" ]; then ok "the pod's lines are there"; else wrong "the pod's lines didn't arrive"; fi

lines=$(logs '{namespace="prod",pod="private-data"}')
while read -r secret; do
  if grep -qF -- "$secret" <<<"$lines"; then wrong "left the cluster: $secret"; else ok "taken out: $secret"; fi
done < <(node -e "$(cat deploy/k3d/private-data.mjs)" secrets)
while read -r kept; do
  if grep -qF -- "$kept" <<<"$lines"; then ok "kept: $kept"; else wrong "lost: $kept"; fi
done < <(node -e "$(cat deploy/k3d/private-data.mjs)" kept)

# Our Postgres doesn't write the values of a slow or refused query (packages/db/src/server-log.test.ts).
# This session makes it do so, to try the net behind it. In quotes: a bare `default` would mean the
# value in our own settings.
kubectl exec --stdin postgres-0 --namespace "$NAMESPACE" -- psql --dbname samepins --quiet >/dev/null 2>&1 <<'SQL' || true
set log_parameter_max_length = -1;
set log_error_verbosity = 'default';
select pg_sleep(0.6), $1 \bind 'made-up-session' \g
create temp table t (street text, city text not null);
insert into t values (
    'Rue Exemple 5', null);
SQL
if [ -n "$(wait_for logs '{container="postgres"} |= "violates not-null"')" ]; then ok "Postgres' errors arrive"; else wrong "Postgres' errors don't arrive"; fi
values='made-up-session|Rue Exemple'
if (($(kubectl logs postgres-0 --namespace "$NAMESPACE" --since=5m | grep -cE "$values") >= 3)); then ok "Postgres did write its queries' values"; else wrong "Postgres wrote no values, so this proves nothing"; fi
expect "they stay here" "" "$(logs '{container="postgres"} |~ "'"$values"'"')"

for namespace in kube-system flux-system cert-manager; do
  if [ -n "$(wait_for logs "{namespace=\"$namespace\"}")" ]; then ok "logs of $namespace"; else wrong "no logs of $namespace"; fi
done


echo "Every question of the alerts and the dashboard (deploy/grafana/) works:"
restarted() { [ "$(logs '{job="events"} |= "name=crash" |= "reason=BackOff"' | wc -l)" -ge 3 ] && echo yes; }
expect "the pod that can't start is noticed" yes "$(wait_for restarted)"
# Here no release and no nightly check runs, and Flux reads no repo: those alerts must fire too.
while IFS=$'\t' read -r id source query below above; do
  value=$(answer "$source" "$query")
  fires=$(jq -n --arg value "$value" --arg below "$below" --arg above "$above" '($value | tonumber? // null) as $n |
    $n != null and (($below != "-" and $n < ($below | tonumber)) or ($above != "-" and $n > ($above | tonumber)))')
  case $id in
    release-not-applied | github-unreachable | nightly-missing | crash-loop) expect "$id fires ($value)" true "$fires" ;;
    # This cluster has another kind of disk, and no certificate.
    database-down | certificate-expiring) if [ "$value" = refused ]; then wrong "$id"; else ok "$id is a valid question ($value)"; fi ;;
    *) expect "$id stays quiet ($value)" false "$fires" ;;
  esac
done < <(jq --raw-output '.[] | [.id, .source, .query, (.fires.below // "-" | tostring), (.fires.above // "-" | tostring)] | join("\t")' deploy/grafana/alerts.json)
while IFS=$'\t' read -r title source query; do
  if [ "$(answer "$source" "$query")" = refused ]; then wrong "panel $title: $query"; else ok "panel $title"; fi
done < <(jq --raw-output '.panels[] | select(.type != "logs") | . as $panel | .targets[] |
  [$panel.title, (if .datasource.type == "loki" then "logs" else "metrics" end), .expr] | join("\t")' deploy/grafana/overview.json)

echo "Alloy may read numbers and logs, nothing else:"
can() { kubectl auth can-i "$1" "$2" ${4:+--subresource="$4"} --namespace "$3" --as=system:serviceaccount:prod:alloy 2>/dev/null || true; }
expect "read the logs of prod" yes "$(can get pods prod log)"
expect "read the events of prod" yes "$(can list events prod)"
expect "read the server's numbers" yes "$(can get nodes prod metrics)"
for namespace in prod flux-system kube-system; do
  for right in "get secrets" "list secrets" "get configmaps" "create pods" "delete pods"; do
    read -r verb kind <<<"$right"
    expect "$right in $namespace" no "$(can "$verb" "$kind" "$namespace")"
  done
  expect "open a shell in $namespace" no "$(can create pods "$namespace" exec)"
done
expect "command the server through its proxy" no "$(can get nodes prod proxy)"

# The same, asked for real with Alloy's own key instead of by asking what it may do.
token=$(kubectl create token alloy --namespace "$NAMESPACE" --duration=10m)
server=$(kubectl config view --minify --output jsonpath='{.clusters[0].cluster.server}')
status=$(curl -sk -o /dev/null -w '%{http_code}' --header @- "$server/api/v1/namespaces/prod/secrets/samepins-db" <<<"Authorization: Bearer $token")
expect "really ask for the database passwords" 403 "$status"

echo "Its memory:"
kubectl get pod --namespace "$NAMESPACE" --selector app.kubernetes.io/name=alloy --output jsonpath='{.items[0].status.containerStatuses[0].restartCount} restarts{"\n"}'
metric 'container_memory_working_set_bytes{container="alloy"} / 1048576' | cut -d. -f1 | sed 's/$/ MiB/'

if ((failures)); then
  kubectl logs deployment/alloy --namespace "$NAMESPACE" --tail 20
  exit 1
fi
