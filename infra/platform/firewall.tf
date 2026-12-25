# The server's firewall (docs/infra/security.md "Network"). Nothing opens SSH, port 80 or the
# Kubernetes API: we come in through SSM, a connection the server itself opens towards AWS.

# CloudFront's addresses, a list AWS keeps up to date.
data "aws_ec2_managed_prefix_list" "cloudfront" {
  name = "com.amazonaws.global.cloudfront.origin-facing"
}

resource "aws_security_group" "server" {
  name        = "samepins-server"
  description = "In: HTTPS from CloudFront. Out: HTTPS."
  vpc_id      = aws_vpc.main.id

  tags = {
    Name = "samepins-server"
  }
}

# This list counts as 55 of the 60 rules a security group may have.
resource "aws_vpc_security_group_ingress_rule" "cloudfront" {
  security_group_id = aws_security_group.server.id
  description       = "HTTPS from CloudFront only"
  prefix_list_id    = data.aws_ec2_managed_prefix_list.cloudfront.id
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

# Everything we call speaks HTTPS: AWS, image registries, GitHub, Stripe. AWS's own DNS and clock
# don't pass through security groups.
#trivy:ignore:AVD-AWS-0104 The services we call have no fixed addresses.
resource "aws_vpc_security_group_egress_rule" "https" {
  security_group_id = aws_security_group.server.id
  description       = "HTTPS to anywhere"
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "tcp"
  from_port         = 443
  to_port           = 443
}

# A rule added by hand is removed by the next apply.
resource "aws_vpc_security_group_rules_exclusive" "server" {
  security_group_id = aws_security_group.server.id
  ingress_rule_ids  = [aws_vpc_security_group_ingress_rule.cloudfront.id]
  egress_rule_ids   = [aws_vpc_security_group_egress_rule.https.id]
}

# AWS gives every network a default security group that lets its members talk. Emptied: whatever
# lands in it by mistake can reach nothing.
resource "aws_default_security_group" "closed" {
  vpc_id  = aws_vpc.main.id
  ingress = []
  egress  = []
}
