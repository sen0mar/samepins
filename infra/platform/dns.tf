locals {
  domain = "samepins.com"
}

data "aws_route53_zone" "main" {
  name = local.domain
}

# CloudFront's way to the server. Visitors never use it: the firewall refuses them.
resource "aws_route53_record" "origin" {
  zone_id = data.aws_route53_zone.main.zone_id
  name    = "origin.${local.domain}"
  type    = "A"
  ttl     = 60
  records = [aws_eip.server.public_ip]
}

# Visitors' way in: CloudFront, over IPv4 and IPv6.
resource "aws_route53_record" "site" {
  for_each = {
    for pair in setproduct(local.site_names, ["A", "AAAA"]) : join(" ", pair) => {
      name = pair[0]
      type = pair[1]
    }
  }

  zone_id = data.aws_route53_zone.main.zone_id
  name    = each.value.name
  type    = each.value.type

  alias {
    name                   = aws_cloudfront_distribution.main.domain_name
    zone_id                = aws_cloudfront_distribution.main.hosted_zone_id
    evaluate_target_health = false
  }
}
