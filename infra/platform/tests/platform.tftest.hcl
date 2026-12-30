mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "only_cloudfront_gets_in_and_only_on_443" {
  assert {
    condition = (
      aws_vpc_security_group_ingress_rule.cloudfront.prefix_list_id == "pl-cloudfront"
      && aws_vpc_security_group_ingress_rule.cloudfront.from_port == 443
      && aws_vpc_security_group_ingress_rule.cloudfront.to_port == 443
      && aws_vpc_security_group_ingress_rule.cloudfront.ip_protocol == "tcp"
      && aws_vpc_security_group_ingress_rule.cloudfront.cidr_ipv4 == null
    )
    error_message = "The only way in is 443 from CloudFront's addresses (docs/infra/security.md \"Network\")."
  }

  assert {
    condition     = data.aws_ec2_managed_prefix_list.cloudfront.name == "com.amazonaws.global.cloudfront.origin-facing"
    error_message = "Use the list of addresses CloudFront calls origins from, kept by AWS."
  }

  assert {
    condition     = length(aws_default_security_group.closed.ingress) == 0 && length(aws_default_security_group.closed.egress) == 0
    error_message = "The VPC's default security group must let nothing through."
  }
}

run "no_other_firewall_rule_can_stay" {
  assert {
    condition = (
      toset(aws_network_interface.server.security_groups) == toset([aws_security_group.server.id])
      && toset(aws_vpc_security_group_rules_exclusive.server.ingress_rule_ids) == toset([aws_vpc_security_group_ingress_rule.cloudfront.id])
      && toset(aws_vpc_security_group_rules_exclusive.server.egress_rule_ids) == toset([aws_vpc_security_group_egress_rule.https.id])
    )
    error_message = "The server has this one security group, with these two rules and no others."
  }
}

run "server_only_goes_out_over_https" {
  assert {
    condition     = aws_vpc_security_group_egress_rule.https.from_port == 443 && aws_vpc_security_group_egress_rule.https.to_port == 443
    error_message = "A hijacked pod must not be able to send spam or scan other machines."
  }
}

run "server_is_small_without_surprise_cpu_charges" {
  assert {
    condition     = aws_instance.server.instance_type == "t4g.small" && aws_instance.server.credit_specification[0].cpu_credits == "standard"
    error_message = "t4g.small in standard mode: AWS's default, unlimited, bills extra CPU use."
  }

  assert {
    condition = (
      aws_instance.server.root_block_device[0].encrypted
      && aws_instance.server.root_block_device[0].volume_type == "gp3"
      && aws_instance.server.root_block_device[0].volume_size == 15
    )
    error_message = "The system disk is an encrypted 15 GB gp3 disk."
  }
}

run "pods_cannot_use_the_servers_role" {
  assert {
    condition = (
      aws_instance.server.metadata_options[0].http_tokens == "required"
      && aws_instance.server.metadata_options[0].http_put_response_hop_limit == 1
    )
    error_message = "IMDSv2 only, and its answers must not travel the extra hop to a pod."
  }
}

run "server_role_only_opens_sessions_pulls_our_images_and_publishes_its_keys" {
  assert {
    condition = toset(flatten([
      for s in jsondecode(aws_iam_role_policy.sessions.policy).Statement : s.Action
      ])) == toset([
      "ssm:UpdateInstanceInformation",
      "ssmmessages:CreateControlChannel",
      "ssmmessages:CreateDataChannel",
      "ssmmessages:OpenControlChannel",
      "ssmmessages:OpenDataChannel",
    ])
    error_message = "Nothing more than Session Manager needs. AWS's ready-made policy also reads every SSM secret."
  }

  assert {
    condition = alltrue([
      for s in jsondecode(aws_iam_role_policy.pull_images.policy).Statement :
      (
        s.Resource == "arn:aws:ecr:eu-west-1:123456789012:repository/samepins/*"
        && toset(flatten([s.Action])) == toset(["ecr:BatchCheckLayerAvailability", "ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"])
      )
      || jsonencode(s.Action) == jsonencode("ecr:GetAuthorizationToken")
    ])
    error_message = "The server may only pull, and only from our own registries."
  }

  assert {
    condition = (
      length(aws_iam_role_policy_attachments_exclusive.server.policy_arns) == 0
      && toset(aws_iam_role_policies_exclusive.server.policy_names) == toset(["sessions", "pull-images", "publish-keys"])
    )
    error_message = "The server's role has these three policies and no others."
  }
}

run "database_disk_is_attached_never_managed_here" {
  assert {
    condition = (
      aws_volume_attachment.database.volume_id == data.aws_ebs_volume.database.id
      && aws_volume_attachment.database.stop_instance_before_detaching
      && aws_subnet.public.availability_zone == data.aws_ebs_volume.database.availability_zone
    )
    error_message = "The server runs in the disk's zone, and is stopped before the disk is taken away."
  }

  assert {
    condition     = !can(regex("mkfs|makefs|wipefs|mke2fs|fs_setup|disk_setup", aws_instance.server.user_data))
    error_message = "The server must never be able to format a disk by itself."
  }
}

run "nothing_can_write_where_the_database_disk_is_missing" {
  assert {
    condition     = strcontains(aws_instance.server.user_data, "mountpoint -q /mnt/database || chattr +i /mnt/database")
    error_message = "Without its disk, Postgres must fail instead of starting empty on the system disk. With it, the disk itself must stay writable."
  }
}

# Found on the real server: Kubernetes started 2 seconds before the disk was mounted, never saw it,
# and "Database down" kept firing.
run "kubernetes_starts_after_the_database_disk" {
  assert {
    condition     = can(regex("(?s)\\n *retry mount_database .*\\n *INSTALL_K3S_SKIP_DOWNLOAD=true", aws_instance.server.user_data))
    error_message = "Kubernetes lists its disks only when it starts, so a new server waits for the database disk first."
  }
}

# Found on the real server: a restart brought neither the disk nor "no SSH" back.
run "a_restart_keeps_the_disk_mounted_and_ssh_off" {
  assert {
    condition = (
      strcontains(aws_instance.server.user_data, "WantedBy=multi-user.target dev-disk-by")
      && strcontains(aws_instance.server.user_data, "systemctl mask --now sshd")
    )
    error_message = "The disk is mounted at every start, not only when it is plugged in, and cloud-init can't start SSH again."
  }
}

run "pods_get_time_to_stop_cleanly" {
  assert {
    condition     = local.kubelet_config.shutdownGracePeriod == "60s" && local.kubelet_config.shutdownGracePeriodCriticalPods == "15s"
    error_message = "When the server stops, Postgres gets 45 s to close its files. Kubernetes' default is none."
  }
}

run "first_start_settings_that_are_hard_to_change_later" {
  assert {
    condition = (
      local.k3s_config["secrets-encryption"]
      && local.k3s_config["secrets-encryption-provider"] == "secretbox"
      && contains(local.k3s_config["kube-apiserver-arg"], "service-account-issuer=https://samepins.com/cluster-identity")
    )
    error_message = "Secrets are encrypted from the first start, and pods' identity tokens name our public address."
  }

  assert {
    condition     = local.k3s_config["node-name"] == "samepins"
    error_message = "A replaced server must keep its name: the database's volume is tied to it."
  }
}

run "server_recovers_when_its_hardware_fails" {
  assert {
    condition = (
      aws_cloudwatch_metric_alarm.recover.metric_name == "StatusCheckFailed_System"
      && toset(aws_cloudwatch_metric_alarm.recover.alarm_actions) == toset(["arn:aws:automate:eu-west-1:ec2:recover"])
    )
    error_message = "A failed AWS machine must move the server to a healthy one."
  }
}

run "warns_before_the_cpu_credits_run_out" {
  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cpu_credits.namespace == "AWS/EC2"
      && aws_cloudwatch_metric_alarm.cpu_credits.metric_name == "CPUCreditBalance"
      && aws_cloudwatch_metric_alarm.cpu_credits.dimensions["InstanceId"] == aws_instance.server.id
    )
    error_message = "Watch the credits of our own server."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cpu_credits.comparison_operator == "LessThanThreshold"
      && aws_cloudwatch_metric_alarm.cpu_credits.threshold == 75
      && aws_cloudwatch_metric_alarm.cpu_credits.statistic == "Minimum"
      && aws_cloudwatch_metric_alarm.cpu_credits.period == 300
      && aws_cloudwatch_metric_alarm.cpu_credits.evaluation_periods == 3
    )
    error_message = "Under 75 for 15 minutes: the email then leaves about half an hour at full speed."
  }

  assert {
    condition = (
      aws_cloudwatch_metric_alarm.cpu_credits.alarm_actions == toset([aws_sns_topic.alerts.arn])
      && aws_cloudwatch_metric_alarm.cpu_credits.ok_actions == toset([aws_sns_topic.alerts.arn])
    )
    error_message = "An email when they run low, and when it is fine again."
  }
}

run "origin_points_to_the_fixed_address" {
  assert {
    condition     = aws_route53_record.origin.name == "origin.samepins.com" && aws_route53_record.origin.type == "A" && aws_route53_record.origin.ttl == 60
    error_message = "origin.samepins.com is CloudFront's way to the server, with a 60 s TTL."
  }
}
