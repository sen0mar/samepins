# One role per kind of pod that calls AWS (docs/infra/security.md "Machines"). A role trusts one
# exact namespace and service account; the pod's side is in deploy/flux/README.md.
locals {
  cluster_identity = {
    arn = aws_iam_openid_connect_provider.cluster.arn
    url = trimprefix(local.cluster_identity_url, "https://")
  }

  zone_arn = "arn:aws:route53:::hostedzone/${data.aws_route53_zone.main.zone_id}"
  ses_arn  = "arn:aws:ses:eu-west-1:${data.aws_caller_identity.current.account_id}"

  # Role name => the pod it is for (namespace/service account), and what it may do.
  pod_roles = {
    # Emails, photos, and what the photo Lambda says (deploy/charts/samepins).
    api = {
      pod = "prod/api"

      statements = [
        {
          # Emails, from one address of ours. `identity/*`: until AWS lifts its limits for new accounts,
          # SES also asks for this right on the address that receives the email.
          Effect = "Allow"
          Action = "ses:SendEmail"
          Resource = [
            "${local.ses_arn}:identity/*",
            "${local.ses_arn}:configuration-set/${aws_sesv2_configuration_set.main.configuration_set_name}",
          ]
          Condition = { StringEquals = { "ses:FromAddress" = "no-reply@${local.domain}" } }
        },
        {
          # It signs the form with which a browser sends a photo, so it needs the right itself.
          Effect   = "Allow"
          Action   = "s3:PutObject"
          Resource = "${local.photos_arn}/incoming/*"
        },
        {
          # The files of photos that someone deleted. Reading one isn't its business.
          Effect   = "Allow"
          Action   = "s3:DeleteObject"
          Resource = ["${local.photos_arn}/incoming/*", "${local.photos_arn}/photos/*"]
        },
        {
          Effect   = "Allow"
          Action   = ["sqs:DeleteMessage", "sqs:ReceiveMessage"]
          Resource = aws_sqs_queue.photos["ready"].arn
        },
      ]
    }

    # The nightly dump (deploy/charts/postgres). It can't read, delete or unlock one, not even its own.
    backup = {
      pod = "prod/backup"

      statements = [{
        Effect   = "Allow"
        Action   = "s3:PutObject"
        Resource = "arn:aws:s3:::${local.backups_bucket}/${local.dumps}"
      }]
    }

    # After a release or a rollback, the pages CloudFront still holds are old (deploy/charts/samepins).
    cdn-invalidation = {
      pod = "prod/cdn-invalidation"

      statements = [{
        Effect   = "Allow"
        Action   = ["cloudfront:CreateInvalidation", "cloudfront:GetInvalidation"]
        Resource = aws_cloudfront_distribution.main.arn
      }]
    }

    # Let's Encrypt asks for a record under these names, to prove that both are ours.
    cert-manager = {
      pod = "cert-manager/cert-manager"

      statements = [
        {
          Effect   = "Allow"
          Action   = "route53:ChangeResourceRecordSets"
          Resource = local.zone_arn

          Condition = {
            "ForAllValues:StringEquals" = {
              "route53:ChangeResourceRecordSetsNormalizedRecordNames" = ["_acme-challenge.origin.${local.domain}", "_acme-challenge.${local.domain}"]
              "route53:ChangeResourceRecordSetsRecordTypes"           = ["TXT"]
            }

            # Without this, a request that names no record at all would pass the check above.
            Null = {
              "route53:ChangeResourceRecordSetsNormalizedRecordNames" = "false"
              "route53:ChangeResourceRecordSetsRecordTypes"           = "false"
            }
          }
        },
        {
          # "Is my change live yet?"
          Effect   = "Allow"
          Action   = "route53:GetChange"
          Resource = "arn:aws:route53:::change/*"
        },
      ]
    }

    # The sample guide's own pictures (deploy/charts/samepins, apps/api/src/sample-guide-job.ts).
    sample-guide = {
      pod = "prod/sample-guide"

      statements = [{
        Effect   = "Allow"
        Action   = "s3:PutObject"
        Resource = "${local.photos_arn}/photos/019a0000-0000-7000-8000-*"
      }]
    }

    # Values encrypted with AWS's own SSM key need no extra right.
    external-secrets = {
      pod = "external-secrets/external-secrets"

      statements = [{
        Effect   = "Allow"
        Action   = "ssm:GetParameter"
        Resource = "arn:aws:ssm:eu-west-1:${data.aws_caller_identity.current.account_id}:parameter/rti/prod/*"
      }]
    }
  }
}

module "pod_role" {
  source   = "../modules/pod-role"
  for_each = local.pod_roles

  name             = each.key
  cluster_identity = local.cluster_identity
  namespace        = split("/", each.value.pod)[0]
  service_account  = split("/", each.value.pod)[1]
  limit            = local.role_limit
  statements       = each.value.statements
}
