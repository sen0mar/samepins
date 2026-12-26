# What nothing that GitHub applies may ever do: the apply role itself, and every role it makes or
# changes (docs/infra/security.md "Machines"). A permissions boundary: it gives no right, it only
# takes away. Without it, whoever may write IAM roles could write one with more rights than their own.
locals {
  account_arn = "arn:aws:iam::${data.aws_caller_identity.current.account_id}"
  limits_arn  = "${local.account_arn}:policy/ci-limits"

  # Changed from the laptop only. Not in any stack: AdminRole, ReadOnlyRole and the users.
  protected_identities = [
    "${local.account_arn}:role/AdminRole",
    "${local.account_arn}:role/ReadOnlyRole",
    "${local.account_arn}:role/disk-snapshots",
    "${local.account_arn}:role/gh-*",
    "${local.account_arn}:policy/*",
    "${local.account_arn}:user/*",
    "${local.account_arn}:group/*",
    "${local.account_arn}:mfa/*",
    "${local.account_arn}:saml-provider/*",
    aws_iam_openid_connect_provider.github.arn,
  ]

  # Reading a bucket's settings, which a plan needs. Never a file.
  read_bucket_settings = ["s3:GetBucket*", "s3:Get*Configuration", "s3:ListBucket*", "s3:ListTagsForResource"]
}

resource "aws_iam_policy" "ci_limits" {
  name        = "ci-limits"
  description = "What nothing that GitHub applies may do. Changed from the laptop only."

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "TheRolesOwnPoliciesDecide"
        Effect   = "Allow"
        Action   = "*"
        Resource = "*"
      },

      # Everything but adding a dump: also copying the bucket elsewhere, and a shorter lock.
      {
        Sid       = "BackupsOnlyGetNewDumps"
        Effect    = "Deny"
        NotAction = concat(local.read_bucket_settings, ["s3:PutObject", "s3:AbortMultipartUpload"])
        Resource  = ["arn:aws:s3:::samepins-backups", "arn:aws:s3:::samepins-backups/*"]
      },
      {
        Sid    = "DiskCopiesClosed"
        Effect = "Deny"
        Action = [
          "dlm:Create*", "dlm:Delete*", "dlm:Update*",
          "ebs:*",
          "ec2:*Snapshot", "ec2:*SnapshotAttribute", "ec2:*SnapshotTier", "ec2:CreateSnapshots",
          "ec2:CreateImage", "ec2:DeleteVolume", "ec2:RegisterImage",
        ]
        Resource = "*"
      },
      {
        Sid       = "NoDiskFromOurCopies"
        Effect    = "Deny"
        Action    = ["ec2:CreateVolume", "ec2:RunInstances"]
        Resource  = "arn:aws:ec2:*::snapshot/*"
        Condition = { StringEquals = { "ec2:Owner" = data.aws_caller_identity.current.account_id } }
      },
      {
        Sid    = "AuditLogClosed"
        Effect = "Deny"
        Action = [
          "cloudtrail:Create*", "cloudtrail:Delete*", "cloudtrail:Put*",
          "cloudtrail:Stop*", "cloudtrail:Update*",
        ]
        Resource = "*"
      },
      {
        Sid       = "AuditFilesClosed"
        Effect    = "Deny"
        NotAction = ["s3:Get*", "s3:List*"]
        Resource  = ["arn:aws:s3:::samepins-audit", "arn:aws:s3:::samepins-audit/*"]
      },
      {
        Sid       = "StateBucketKeepsItsSettings"
        Effect    = "Deny"
        NotAction = ["s3:Get*", "s3:List*", "s3:PutObject", "s3:DeleteObject"]
        Resource  = ["arn:aws:s3:::samepins-tfstate", "arn:aws:s3:::samepins-tfstate/*"]
      },
      {
        Sid      = "BootstrapStateClosed"
        Effect   = "Deny"
        Action   = ["s3:PutObject", "s3:DeleteObject"]
        Resource = "arn:aws:s3:::samepins-tfstate/bootstrap.*"
      },

      # No way to more rights: not by changing or borrowing these, nor by making a role without this limit.
      {
        Sid       = "ProtectedIdentities"
        Effect    = "Deny"
        NotAction = ["iam:Get*", "iam:List*", "iam:Simulate*"]
        Resource  = local.protected_identities
      },
      {
        Sid    = "RolesCarryThisLimit"
        Effect = "Deny"
        Action = [
          "iam:AttachRolePolicy",
          "iam:CreateRole",
          "iam:PutRolePermissionsBoundary",
          "iam:PutRolePolicy",
          "iam:UpdateAssumeRolePolicy",
        ]
        Resource  = "*"
        Condition = { StringNotEquals = { "iam:PermissionsBoundary" = local.limits_arn } }
      },
      {
        Sid      = "TheLimitStays"
        Effect   = "Deny"
        Action   = "iam:DeleteRolePermissionsBoundary"
        Resource = "*"
      },
      {
        Sid      = "NoLongContracts"
        Effect   = "Deny"
        Action   = "ec2:Purchase*"
        Resource = "*"
      },
    ]
  })
}
