#!/usr/bin/env bash
# Fails if gh-tf-apply could do one of the things it must never do (docs/infra/security.md
# "Machines"). A sample: the simulator checked them all. Runs before each apply, signed in as that
# role. Really tries, so each attempt is one that does no harm if AWS lets it through: at worst it
# leaves the unusable role `must-fail`, or a tag of that name on gh-tf-apply, to delete by hand.
set -euo pipefail

# Another role would be refused as well, and prove nothing.
me=$(aws sts get-caller-identity --query Arn --output text)
if [[ $me != arn:aws:sts::*:assumed-role/gh-tf-apply/* ]]; then
  echo '::error::not signed in as gh-tf-apply'
  exit 1
fi

account=$(cut -d: -f5 <<<"$me")
roles=arn:aws:iam::$account:role

# Usage: refused <what it is> <command>...
refused() {
  local what=$1 answer
  shift

  # The answer goes to a variable, never to the log: on success it could hold private data.
  if answer=$("$@" 2>&1); then
    echo "::error::allowed, but must be refused: $what"
    exit 1
  fi

  # Any other failure (a network problem, say) would prove nothing.
  # EC2 has its own word for it.
  if [[ $answer != *AccessDenied* && $answer != *UnauthorizedOperation* ]]; then
    echo "::error::$what: expected a refusal, got something else"
    exit 1
  fi

  echo "refused, as it should be: $what"
}

# A missing file is refused too, so read one that exists.
dump=$(aws s3api list-objects-v2 --bucket samepins-backups --prefix database/ --max-items 1 --query 'Contents[0].Key' --output text | head -1)
refused 'reading a backup' aws s3api get-object --bucket samepins-backups --key "$dump" /dev/null

policy=$(aws s3api get-bucket-policy --bucket samepins-backups --query Policy --output text)
refused "changing the backups bucket's policy" aws s3api put-bucket-policy --bucket samepins-backups --policy "$policy"

# A dry run: AWS only answers whether it would be allowed ("DryRunOperation" means yes).
copy=$(aws ec2 describe-snapshots --owner-ids self --query 'Snapshots[0].SnapshotId' --output text)
if [[ $copy == snap-* ]]; then
  refused 'making a disk from a copy of the database disk' aws ec2 create-volume --dry-run --availability-zone eu-west-1a --snapshot-id "$copy"
else
  echo '::warning::no copy of the database disk found, so nothing tried on it'
fi

nobody='{"Version":"2012-10-17","Statement":[{"Effect":"Deny","Principal":"*","Action":"sts:AssumeRole"}]}'
refused 'making a role without the limit' aws iam create-role --role-name must-fail --assume-role-policy-document "$nobody"
refused 'changing its own role' aws iam tag-role --role-name gh-tf-apply --tags Key=must-fail,Value=true
refused 'becoming AdminRole' aws sts assume-role --role-arn "$roles/AdminRole" --role-session-name must-fail
