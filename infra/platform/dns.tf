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
