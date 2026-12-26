# For check-app.sh: the real alerts (deploy/alerts/), sent to a stand-in for GitHub and Discord
# (alert-receiver.mjs) instead of to the real ones.

RECEIVER=http://alert-receiver.default.svc:8080

start_alerts() {
  kubectl create configmap alert-receiver --namespace default --from-file=deploy/k3d/alert-receiver.mjs \
    --dry-run=client --output yaml | kubectl apply --filename - >/dev/null

  kubectl apply --filename - >/dev/null <<YAML
apiVersion: v1
kind: Pod
metadata: { name: alert-receiver, namespace: default, labels: { app: alert-receiver } }
spec:
  containers:
    - name: receiver
      image: samepins/api:$TAG
      imagePullPolicy: Never
      command: [node, /srv/alert-receiver.mjs]
      volumeMounts: [{ name: code, mountPath: /srv }]
  volumes: [{ name: code, configMap: { name: alert-receiver } }]
---
apiVersion: v1
kind: Service
metadata: { name: alert-receiver, namespace: default }
spec:
  selector: { app: alert-receiver }
  ports: [{ port: 8080 }]
YAML
  kubectl wait pod/alert-receiver --namespace default --for=condition=Ready --timeout=60s >/dev/null

  # In prod External Secrets makes these two (deploy/alerts/secrets.yaml).
  kubectl create secret generic flux-github --namespace "$NAMESPACE" --from-literal=token=none \
    --dry-run=client --output yaml | kubectl apply --filename - >/dev/null
  kubectl create secret generic flux-discord --namespace "$NAMESPACE" --from-literal=address="$RECEIVER/discord" \
    --dry-run=client --output yaml | kubectl apply --filename - >/dev/null

  sed "s|https://github.com/|$RECEIVER/|" deploy/alerts/failed-release.yaml | kubectl apply --filename - >/dev/null
}

stop_alerts() {
  kubectl delete --ignore-not-found --filename deploy/alerts/failed-release.yaml >/dev/null
  kubectl delete secret/flux-github secret/flux-discord --namespace "$NAMESPACE" --ignore-not-found >/dev/null
  kubectl delete pod/alert-receiver service/alert-receiver configmap/alert-receiver --namespace default \
    --ignore-not-found --grace-period=1 >/dev/null
}

# received <jq filter>: on { statuses, messages }, everything Flux sent so far.
received() {
  kubectl get --raw "/api/v1/namespaces/default/services/alert-receiver:8080/proxy/received" | jq --raw-output "$1"
}

# wait_for_alert <jq filter> <answer>: the alert leaves a moment after the failure. Prints the last answer.
wait_for_alert() {
  local answer before=$SECONDS
  until answer=$(received "$1") && [ "$answer" = "$2" ] || ((SECONDS - before > 60)); do sleep 1; done
  echo "$answer"
}
