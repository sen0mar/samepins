# DNS for the product. The domain itself is registered at Namecheap, whose nameserver setting
# points here (docs/infra/decisions-platform.md "Domain / DNS").
resource "aws_route53_zone" "main" {
  name    = "samepins.com"
  comment = "Samepins"

  lifecycle {
    prevent_destroy = true
  }
}
