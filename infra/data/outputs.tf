output "zone_id" {
  value = aws_route53_zone.main.zone_id
}

output "name_servers" {
  description = "The four nameservers to set at Namecheap."
  value       = aws_route53_zone.main.name_servers
}

output "buckets" {
  value = {
    photos  = module.photos.name
    site    = module.site.name
    backups = module.backups.name
    audit   = module.audit.name
  }
}

output "database_disk" {
  value = {
    id                = aws_ebs_volume.database.id
    availability_zone = aws_ebs_volume.database.availability_zone
  }
}

output "registry_urls" {
  value = { for name, repo in aws_ecr_repository.this : name => repo.repository_url }
}
