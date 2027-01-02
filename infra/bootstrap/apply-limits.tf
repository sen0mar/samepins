# What nothing that GitHub applies may ever do: the apply role itself, and every role it makes or
# changes (docs/infra/security.md "Machines"). A permissions boundary: it gives no right, it only
# takes away. Without it, whoever may write IAM roles could write one with more rights than their own.
#
# It lists what is possible, not what is forbidden: AWS has hundreds of services, and one of them
# would always be forgotten (joining someone else's organization would hand over the whole account).
# So a role that needs a new service needs a line here first, applied from the laptop.
locals {
  account_arn = "arn:aws:iam::${data.aws_caller_identity.current.account_id}"
  limits_arn  = "${local.account_arn}:policy/ci-limits"

  # What the stacks data and platform are made of: also the rights of gh-tf-apply (apply-rights.tf).
  managed_actions = concat(
    [
      for service in ["access-analyzer", "acm", "cloudfront", "cloudwatch", "ecr", "events", "lambda", "logs", "route53", "sns", "sqs", "wafv2"] :
      "${service}:*"
    ],
    [for action in local.server_actions : "ec2:${action}"],
    local.email_settings,
  )

  # Setting up SES. Left out on purpose: sending, and the policies on an identity, which could let
  # another AWS account send as us.
  email_settings = [
    "ses:*ConfigurationSet*", "ses:*EmailIdentity", "ses:PutEmailIdentity*",
    "ses:*TagResource", "ses:ListTagsForResource",
  ]

  # The network and the server. Left out on purpose: everything about snapshots and images, and the
  # other ways to start a server (Spot, fleets), which could start one with a copy of the database.
  server_actions = [
    "*Address", "*InternetGateway", "*NetworkInterface*", "*Route", "*RouteTable*",
    "*SecurityGroup*", "*Subnet", "*Tags", "*Vpc", "Describe*", "Get*",
    "ModifyAddressAttribute", "ModifySubnetAttribute", "ModifyVpcAttribute",
    "*IamInstanceProfile*", "ModifyInstance*", "RebootInstances", "RunInstances", "StartInstances",
    "StopInstances", "TerminateInstances",
    "AttachVolume", "CreateVolume", "DetachVolume", "ModifyVolume",
  ]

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
      # Only what the stacks hold, and what our pods and server do. No other service, and no other
      # role: sts allows nothing but asking "who am I?".
      {
        Sid    = "OnlyThese"
        Effect = "Allow"
        Action = concat(local.managed_actions, [
          "cloudtrail:Describe*", "cloudtrail:Get*", "cloudtrail:List*",
          "dlm:Get*", "dlm:List*",
          "iam:*InstanceProfile*", "iam:*OpenIDConnectProvider*", "iam:*Role*",
          "iam:Get*", "iam:List*", "iam:Simulate*",
          "s3:*",
          "ses:SendEmail",
          "ssm:GetParameter*", "ssm:UpdateInstanceInformation", "ssmmessages:*",
          "sts:GetCallerIdentity",
        ])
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
        Sid       = "NoDiskFromOurCopies"
        Effect    = "Deny"
        Action    = ["ec2:CreateVolume", "ec2:RunInstances"]
        Resource  = "arn:aws:ec2:*::snapshot/*"
        Condition = { StringEquals = { "ec2:Owner" = data.aws_caller_identity.current.account_id } }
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

      # AWS finds the disk to copy every night by its name tag.
      {
        Sid       = "DatabaseDiskKeepsItsTags"
        Effect    = "Deny"
        Action    = ["ec2:CreateTags", "ec2:DeleteTags"]
        Resource  = "arn:aws:ec2:*:*:volume/*"
        Condition = { StringEquals = { "aws:ResourceTag/Name" = "samepins-database" } }
      },
      {
        Sid      = "DiskCopiesKeepTheirTags"
        Effect   = "Deny"
        Action   = ["ec2:CreateTags", "ec2:DeleteTags"]
        Resource = "arn:aws:ec2:*::snapshot/*"
      },

      # A request through an access point names that instead of the bucket, so the lines above might
      # not see it.
      {
        Sid      = "NoSideDoorToBuckets"
        Effect   = "Deny"
        Action   = "s3:*AccessPoint*"
        Resource = "*"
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

      # AWS makes these for its own services, with rights this limit doesn't cover.
      {
        Sid      = "NoRolesForAwsServices"
        Effect   = "Deny"
        Action   = "iam:CreateServiceLinkedRole"
        Resource = "*"
      },
    ]
  })
}
