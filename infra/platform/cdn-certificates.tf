# The certificate visitors see. CloudFront only takes certificates from us-east-1. AWS renews it by
# itself as long as the DNS records below exist.
resource "aws_acm_certificate" "site" {
  region = "us-east-1"

  domain_name               = local.domain
  subject_alternative_names = ["www.${local.domain}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "certificate" {
  for_each = local.site_names

  zone_id = data.aws_route53_zone.main.zone_id
  name    = local.certificate_proofs[each.key].resource_record_name
  type    = local.certificate_proofs[each.key].resource_record_type
  ttl     = 60
  records = [local.certificate_proofs[each.key].resource_record_value]
}

locals {
  site_names = toset([local.domain, "www.${local.domain}"])

  # The DNS record AWS wants to see for each name, to know the domain is ours.
  certificate_proofs = {
    for o in aws_acm_certificate.site.domain_validation_options : o.domain_name => o
  }
}

resource "aws_acm_certificate_validation" "site" {
  region = "us-east-1"

  certificate_arn         = aws_acm_certificate.site.arn
  validation_record_fqdns = [for r in aws_route53_record.certificate : r.fqdn]
}

# The certificate CloudFront shows to the server, to prove it is ours and not another AWS
# customer's. Made by origin-certificate.sh, which never keeps its private key; the server checks
# it against deploy/traefik/origin-client-ca.crt. A new one has a new name, so it is only used once
# this line says so (infra/README.md "Renew CloudFront's certificate for the server").
data "aws_acm_certificate" "origin_client" {
  region = "us-east-1"

  domain    = "cloudfront-2026-12.${local.domain}"
  types     = ["IMPORTED"]
  statuses  = ["ISSUED"]
  key_types = ["EC_prime256v1"]
}
