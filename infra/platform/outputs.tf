output "server" {
  value = {
    id      = aws_instance.server.id
    address = aws_eip.server.public_ip
    origin  = aws_route53_record.origin.name
  }
}

output "network" {
  value = {
    vpc_id            = aws_vpc.main.id
    subnet_id         = aws_subnet.public.id
    security_group_id = aws_security_group.server.id
  }
}

output "cluster_identity_url" {
  description = "Where AWS reads the cluster's public keys."
  value       = local.cluster_identity_url
}

output "cdn" {
  value = {
    distribution_id  = aws_cloudfront_distribution.main.id
    distribution_arn = aws_cloudfront_distribution.main.arn
    address          = aws_cloudfront_distribution.main.domain_name
    photo_key_id     = aws_cloudfront_public_key.photos.id
  }
}
