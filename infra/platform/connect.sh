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

# A new server has new keys, so the file is fetched every time. It gives full control of the
# cluster: only you can read it, and it never goes through Run Command, which keeps its output.
# SSM stops as soon as its input ends, before the answer arrives: `sleep` keeps it open.
umask 077
mkdir -p ~/.kube
kubeconfig=$(aws ssm start-session --target "$server" --document-name AWS-StartInteractiveCommand \
  --parameters '{"command":["sudo cat /etc/rancher/k3s/k3s.yaml"]}' < <(sleep 60) |
  tr -d '\r' | sed -n '/^apiVersion:/,/client-key-data:/p')
[ -n "$kubeconfig" ] || { echo "The cluster isn't ready yet: try again in a minute." >&2; exit 1; }
printf '%s\n' "$kubeconfig" >"$KUBECONFIG_FILE"

echo "Cluster keys saved in $KUBECONFIG_FILE"
exec aws ssm start-session --target "$server" --document-name AWS-StartPortForwardingSession \
  --parameters '{"portNumber":["6443"],"localPortNumber":["6443"]}'
