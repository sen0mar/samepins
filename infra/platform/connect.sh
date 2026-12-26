#!/usr/bin/env bash
# Opens a private way to the cluster through SSM and keeps it open until Ctrl-C. Meanwhile, in
# another terminal:   export KUBECONFIG=~/.kube/samepins.yaml   then   kubectl get nodes
# Sign in first: aws login --profile samepins
set -euo pipefail

export AWS_PROFILE=samepins-admin AWS_REGION=eu-west-1
KUBECONFIG_FILE=~/.kube/samepins.yaml

server=$(aws ec2 describe-instances --query 'Reservations[].Instances[].InstanceId' --output text \
  --filters Name=tag:Name,Values=samepins-server Name=instance-state-name,Values=running)
[ -n "$server" ] || { echo "No running server found." >&2; exit 1; }

# A new server has new keys, so they are fetched every time. They give full control of the cluster:
# only you can read the file, and they never go through Run Command, which keeps its output. The
# server's own file is not used as it is: cluster-keys.mjs says why.
# SSM stops as soon as its input ends, before the answer arrives: `sleep` keeps it open.
umask 077
mkdir -p ~/.kube
rm -f "$KUBECONFIG_FILE" # an old one must not stay in use when this fails
if ! kubeconfig=$(aws ssm start-session --target "$server" --document-name AWS-StartInteractiveCommand \
  --parameters '{"command":["sudo cat /etc/rancher/k3s/k3s.yaml"]}' < <(sleep 60) |
  node "$(dirname "$0")/cluster-keys.mjs") || [ -z "$kubeconfig" ]; then
  echo "No usable cluster keys (reason above). Is the server new? Try again in a minute." >&2
  exit 1
fi
printf '%s\n' "$kubeconfig" >"$KUBECONFIG_FILE"

echo "Cluster keys saved in $KUBECONFIG_FILE"
exec aws ssm start-session --target "$server" --document-name AWS-StartPortForwardingSession \
  --parameters '{"portNumber":["6443"],"localPortNumber":["6443"]}'
