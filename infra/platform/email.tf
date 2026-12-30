# The app's emails: SES, and the DNS records that prove they are ours (docs/infra/security.md).
# The API sends them, with the role `api` (pod-roles.tf).
locals {
  bounce_domain = "mail.${local.domain}"

  # SPF: who may send under a name. SES sends as mail.samepins.com, and nobody as samepins.com
  # itself: what a reader sees after "From" is proved by the signature instead.
  senders = {
    (local.domain)        = "v=spf1 -all"
    (local.bounce_domain) = "v=spf1 include:amazonses.com -all"
  }
}

# SES signs every email (DKIM). AWS holds the private key and changes it by itself.
resource "aws_sesv2_email_identity" "domain" {
  email_identity         = local.domain
  configuration_set_name = aws_sesv2_configuration_set.main.configuration_set_name

  dkim_signing_attributes {
    next_signing_key_length = "RSA_2048_BIT"
  }
}

# The public side of the signature. AWS always gives three.
resource "aws_route53_record" "dkim" {
  count = 3

  zone_id = data.aws_route53_zone.main.zone_id
  name    = "${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}._domainkey.${local.domain}"
  type    = "CNAME"
  ttl     = 1800
  records = ["${aws_sesv2_email_identity.domain.dkim_signing_attributes[0].tokens[count.index]}.dkim.amazonses.com"]
}

# Bounces come back to a name of ours instead of amazonses.com.
resource "aws_sesv2_email_identity_mail_from_attributes" "domain" {
  email_identity   = aws_sesv2_email_identity.domain.email_identity
  mail_from_domain = local.bounce_domain

  # If this record ever breaks, emails still leave, with Amazon's name.
  behavior_on_mx_failure = "USE_DEFAULT_VALUE"
}

resource "aws_route53_record" "bounces" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = local.bounce_domain
  type    = "MX"
  ttl     = 1800
  records = ["10 feedback-smtp.eu-west-1.amazonses.com"]
}

resource "aws_route53_record" "senders" {
  for_each = local.senders

  zone_id = data.aws_route53_zone.main.zone_id
  name    = each.key
  type    = "TXT"
  ttl     = 1800
  records = [each.value]
}

# An email that says samepins.com and isn't signed by us is refused.
resource "aws_route53_record" "dmarc" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "_dmarc.${local.domain}"
  type    = "TXT"
  ttl     = 1800
  records = ["v=DMARC1; p=reject"]
}

# How our emails are sent.
resource "aws_sesv2_configuration_set" "main" {
  configuration_set_name = "samepins"

  # Codes and links to accounts: encrypted on the way, or not sent.
  delivery_options {
    tls_policy = "REQUIRE"
  }

  # An address that doesn't exist, or whose owner said "spam", is not written to again. AWS stops
  # accounts that insist.
  suppression_options {
    suppressed_reasons = ["BOUNCE", "COMPLAINT"]
  }
}
