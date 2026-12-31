#!/usr/bin/env bash
# Deploys the app with Flux in the throwaway cluster, from a release file like prod's, and proves:
# only the release decides what runs, a good release passes its smoke test, and a bad one is rolled
# back without anybody's help and reported (docs/infra/ci-cd.md "Deploy order"). Run after deploy/k3d/check-flux.sh,
# last. Flux reads the commit from GitHub: on the laptop, push it first.
set -euo pipefail

NAMESPACE=prod
REGISTRY=226618802506.dkr.ecr.eu-west-1.amazonaws.com
NODE=k3d-samepins-server-0
TAG=${TAG:-$(kubectl get deploy api --namespace "$NAMESPACE" --output jsonpath='{.spec.template.spec.containers[0].image}' | cut -d: -f2)}
INGRESS=http://traefik.kube-system.svc

# Like prod: a branch, and one commit on it. A PR's commit is on no branch here, and Flux can't read
# the one CI runs on (the PR merged into main), so there it reads the PR's own last commit.
if [[ ${GITHUB_REF:-} == refs/pull/* ]]; then
  COMMIT=$(git rev-parse 'HEAD^2')
  git cat-file -e "$COMMIT:deploy/app/release.yaml" || { echo "This PR is too old for this check: update its branch from main."; exit 1; }
  REF="{ \"name\": \"${GITHUB_REF%/merge}/head\" }"
else
  COMMIT=$(git rev-parse HEAD)
  REF="{ \"branch\": \"${GITHUB_REF_NAME:-$(git branch --show-current)}\", \"commit\": \"$COMMIT\" }"
fi

work=$(mktemp -d)
failures=0

. deploy/k3d/alerts.sh

expect() {
  if [[ $3 =~ ^($2)$ ]]; then echo "  ✓ $1: $3"; else
    echo "  ✗ $1: should be $2, got '$3'"
    failures=$((failures + 1))
  fi
}

flux() { kubectl --namespace flux-system "$@"; }

# condition <type>: of the app's HelmRelease, once Flux has seen its newest version.
condition() {
  flux get helmrelease samepins --output json 2>/dev/null | jq --raw-output --arg type "$1" \
    'select(.status.observedGeneration == .metadata.generation) | .status.conditions[]? | select(.type == $type) | .status' || true
}

whole_app() { flux get kustomization app --output jsonpath='{.status.conditions[?(@.type=="Ready")].status}'; }
job() { kubectl get job "$1" --namespace "$NAMESPACE" --output jsonpath='{.status.conditions[?(@.status=="True")].type}' 2>/dev/null || true; }
running() { kubectl get deployment "$1" --namespace "$NAMESPACE" --output jsonpath="{.spec.template.spec.containers[0]$2}"; }

# The laptop's version of the app comes back at the end, as up.sh installed it.
cleanup() {
  stop_alerts
  flux delete kustomization/app --ignore-not-found >/dev/null
  flux delete helmrelease/samepins --ignore-not-found >/dev/null
  flux delete "gitrepository/release-$COMMIT" --ignore-not-found >/dev/null
  kubectl delete networkpolicy/smoke-test-in-cluster --namespace "$NAMESPACE" --ignore-not-found >/dev/null
  helm upgrade --install samepins deploy/charts/samepins --namespace "$NAMESPACE" \
    --values "$work/values.yaml" --wait --timeout 3m >/dev/null
  rm -rf "$work"
}

echo "Only a release changes the app:"
kubectl create --dry-run=client --output json --recursive --filename deploy/flux/pieces | jq --slurp '[.[] | .items[]? // .]' >"$work/pieces.json"
expect "one piece reads the release file" release \
  "$(jq --raw-output '.[] | select(.spec.path? | tostring | test("releases")) | .metadata.name' "$work/pieces.json" | paste -sd, -)"
expect "it adds nothing of its own" deletionPolicy,interval,path,prune,retryInterval,sourceRef,timeout \
  "$(jq --raw-output '.[] | select(.metadata.name == "release") | .spec | keys | join(",")' "$work/pieces.json")"
expect "nothing else that main applies installs the app" "" \
  "$(grep -rlE 'charts/samepins|deploy/app' deploy --include='*.yaml' --include='*.yml' | grep -vE '^deploy/(app|charts|releases)/' || true)"
expect "the folder holds the release and nothing else" "deploy/releases/README.md(,deploy/releases/prod.yaml)?" \
  "$(git ls-files deploy/releases | paste -sd, -)"

# The images of this cluster, under the names prod uses. The checksum is the image's own.
for app in api web; do
  digest=$(docker exec "$NODE" ctr --namespace k8s.io images ls | awk -v name="docker.io/samepins/$app:$TAG" '$1 == name { print $3 }')
  docker exec "$NODE" ctr --namespace k8s.io images tag --force "docker.io/samepins/$app:$TAG" "$REGISTRY/samepins/$app@$digest" >/dev/null
  printf -v "$app" '%s@%s' "$COMMIT" "$digest"
done

COMMIT=$COMMIT API=$api WEB=$web node --input-type=module --eval "
  import { formatRelease } from './scripts/release/release-file.mjs';
  const { COMMIT, API, WEB } = process.env;
  process.stdout.write(formatRelease({ commit: COMMIT, api: API, web: WEB }));" >"$work/prod.yaml"
kubectl create --dry-run=client --output json --filename "$work/prod.yaml" | jq --slurp '[.[] | .items[]? // .]' >"$work/prod.json"
expect "it waits for pieces that exist" "" \
  "$(jq --raw-output --slurpfile pieces "$work/pieces.json" \
    '(.[] | .spec.dependsOn[]?.name) as $name | select([$pieces[0][] | select(.metadata.name == $name)] == []) | $name' "$work/prod.json")"

# Flux has seen a newer version of the app than last time, and has stopped working on it.
finished() {
  local generation
  generation=$(flux get helmrelease samepins --output jsonpath='{.metadata.generation}' 2>/dev/null) || return 1

  [ "$generation" -gt "${generation_seen:-0}" ] &&
    [[ "$(condition Ready)" == True || "$(condition Stalled)" == True ]]
}

# apply_release <settings>: applies the release file, with what must differ here: a commit that isn't
# on main yet, no pieces to wait for, no CloudFront, no errors sent to the real Sentry, and a sample
# guide without pictures: AWS doesn't know this cluster, so nothing can upload them or sign their links.
apply_release() {
  jq --argjson ref "$REF" --arg patch "$(jq --null-input --argjson values "$1" '{
      apiVersion: "helm.toolkit.fluxcd.io/v2", kind: "HelmRelease", metadata: { name: "samepins" }, spec: { values: ({
        sentry: { dsn: "" }, photos: { signingKeyId: "" }, sampleGuide: { awsRole: "", photosBucket: "" }
      } + $values) }
    }')" '.[] | if .kind == "GitRepository" then .spec.ref = $ref
      else del(.spec.dependsOn) | .spec.patches = [{ target: { kind: "HelmRelease" }, patch: $patch }] end' \
    "$work/prod.json" | kubectl apply --filename - >/dev/null
}

# release <settings>: applies it, then waits until Flux has finished with it.
release() {
  local before=$SECONDS broken=
  apply_release "$1"

  until finished; do
    # A file Flux can't use never gets better: stop at once.
    broken=$(flux get kustomization app --output json |
      jq --raw-output '.status.conditions[]? | select(.type == "Ready" and .status == "False" and (.reason | test("Artifact|Build"))) | .message')

    if [[ $broken == *"not found: stat"* || $broken == *"build failed"* ]] || ((SECONDS - before > 180)); then
      echo "Flux didn't finish: ${broken:-no answer within 3 minutes}"
      flux get gitrepositories,kustomizations,helmreleases
      kubectl get pods,jobs --namespace "$NAMESPACE"
      exit 1
    fi
    sleep 1
  done
  generation_seen=$(flux get helmrelease samepins --output jsonpath='{.metadata.generation}')
  echo "  (took $((SECONDS - before)) s)"
}

good='{"cdn":{"distributionId":""},"smokeTest":{"url":"'$INGRESS'"}}'
no_answer='{"cdn":{"distributionId":""},"smokeTest":{"url":"http://127.0.0.1:9","attempts":2},"api":{"logLevel":"debug"}}'
no_cdn='{"smokeTest":{"url":"'$INGRESS'"},"api":{"logLevel":"debug"}}'

helm get values samepins --namespace "$NAMESPACE" --output yaml >"$work/values.yaml"
trap cleanup EXIT
helm uninstall samepins --namespace "$NAMESPACE" --wait >/dev/null
kubectl delete jobs --all --namespace "$NAMESPACE" >/dev/null

# In prod the smoke test goes out and comes back through CloudFront; here, straight to the ingress.
kubectl apply --filename - >/dev/null <<YAML
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: smoke-test-in-cluster, namespace: $NAMESPACE }
spec:
  podSelector: { matchLabels: { app.kubernetes.io/name: smoke-test } }
  policyTypes: [Egress]
  egress: [{ to: [{ namespaceSelector: { matchLabels: { kubernetes.io/metadata.name: kube-system } } }] }]
YAML

start_alerts

echo "A first release whose smoke test fails:"
apply_release "$no_answer"
waited=$SECONDS
until [ -n "$(job smoke-test)" ] && [ "$(flux get helmrelease samepins --output jsonpath='{.status.conditions[?(@.type=="TestSuccess")].status}')" = False ]; do
  if ((SECONDS - waited > 120)); then echo "  ✗ its smoke test didn't end within 2 minutes"; exit 1; fi
  sleep 1
done
expect "stays: there is nothing to go back to" 2 "$(kubectl get deployment api --namespace "$NAMESPACE" --output jsonpath='{.status.readyReplicas}')"
generation_seen=$(flux get helmrelease samepins --output jsonpath='{.metadata.generation}')
expect "Discord hears about it" 1 "$(wait_for_alert '.messages | length' 1)"
expect "GitHub doesn't yet: Flux tries once more in 5 minutes" 0 "$(received '.statuses | length')"

echo "A good release right after it, without waiting for the retry:"
release "$good"
expect "comes from this very commit" ".*$COMMIT.*" "$(flux get "gitrepository/release-$COMMIT" --output jsonpath='{.status.artifact.revision}')"
expect "is installed" True "$(condition Ready)"
expect "runs exactly its api image" "$REGISTRY/samepins/api:$api" "$(running api .image)"
expect "and its web image" "$REGISTRY/samepins/web:$web" "$(running web .image)"
expect "after its migrations" '.*Complete.*' "$(job db-migrate)"
expect "and passed its smoke test" '.*Complete.*' "$(job smoke-test)"
expect "nobody is alerted" "1 0" "$(received '"\(.messages | length) \(.statuses | length)"')"

echo "A release whose smoke test fails:"
release "$no_answer"
expect "is refused" False "$(condition Ready)"
expect "after a real test" '.*Failed.*' "$(job smoke-test)"
expect "and the one before runs again" info "$(running api '.env[?(@.name=="LOG_LEVEL")].value')"

told=$SECONDS
until [ "$(whole_app)" = False ] || ((SECONDS - told > 60)); do sleep 1; done
expect "and Flux says so for the whole app, soon" False "$(whole_app)"
expect "GitHub gets a failed status on the released commit" "failure flux/release $COMMIT" \
  "$(wait_for_alert '.statuses[] | "\(.state) \(.context) \(.sha)"' "failure flux/release $COMMIT")"
expect "Discord gets one message" 2 "$(wait_for_alert '.messages | length' 2)"
expect "which says what failed" '.*Helm test failed.*' "$(received '.messages[-1].attachments[0].text' | tr '\n' ' ')"

echo "A release that can't clear CloudFront's pages (AWS doesn't know this cluster):"
release "$no_cdn"
expect "is refused" False "$(condition Ready)"
expect "Discord hears about it" 3 "$(wait_for_alert '.messages | length' 3)"
expect "because AWS said no" '.*(InvalidIdentityToken|AccessDenied).*' \
  "$(kubectl logs job/cdn-invalidation --namespace "$NAMESPACE" 2>/dev/null | grep -oE 'InvalidIdentityToken|AccessDenied' | head -1)"
expect "and the one before runs again" info "$(running api '.env[?(@.name=="LOG_LEVEL")].value')"

# Flux looks at the failed release again every minute (retryInterval); here, right now.
asked=$(date +%s)
flux annotate --overwrite kustomization app reconcile.fluxcd.io/requestedAt="$asked" >/dev/null
flux wait kustomization/app --for=jsonpath='{.status.lastHandledReconcileAt}'="$asked" --timeout=60s >/dev/null
sleep 5
expect "and nobody is told the same thing twice" "3 1" "$(received '"\(.messages | length) \(.statuses | length)"')"

echo "The next good release:"
release '{"cdn":{"distributionId":""},"smokeTest":{"url":"'$INGRESS'"},"api":{"logLevel":"warn"}}'
expect "works: a failed one blocks nothing" True "$(condition Ready)"
expect "and runs" warn "$(running api '.env[?(@.name=="LOG_LEVEL")].value')"

if ((failures)); then exit 1; fi
