# The one server. It is disposable: everything on it comes from this repo, and the data is on the
# database disk (docs/infra/operations.md "Storage & data durability").
locals {
  # Amazon Linux 2023 for arm64, release 2023.12.20261219. It never updates itself: about once a
  # month, put the newest image here, which replaces the server (infra/README.md "Update the
  # server").
  server_image = "ami-08e1a2706c001d237"
}

# The network card and its fixed address outlive the server, so a new one is online from its
# first second, at the same address.
resource "aws_network_interface" "server" {
  subnet_id       = aws_subnet.public.id
  security_groups = [aws_security_group.server.id]
  description     = "samepins-server"

  tags = {
    Name = "samepins-server"
  }
}

resource "aws_eip" "server" {
  domain            = "vpc"
  network_interface = aws_network_interface.server.id

  tags = {
    Name = "samepins-server"
  }

  depends_on = [aws_internet_gateway.main]
}

resource "aws_instance" "server" {
  ami                  = local.server_image
  instance_type        = "t4g.small"
  iam_instance_profile = aws_iam_instance_profile.server.name

  primary_network_interface {
    network_interface_id = aws_network_interface.server.id
  }

  # AWS's default for this type, `unlimited`, bills extra CPU use.
  credit_specification {
    cpu_credits = "standard"
  }

  # The metadata service hands out the server's role. Its answers may travel one hop, so they
  # reach the server but never a pod.
  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    volume_type = "gp3"
    volume_size = 15
    encrypted   = true
  }

  user_data                   = "#cloud-config\n${yamlencode(local.first_boot)}"
  user_data_replace_on_change = true

  tags = {
    Name = "samepins-server"
  }

  # The first start downloads k3s, so it needs the internet and its role's rights.
  depends_on = [
    aws_eip.server,
    aws_route_table_association.public,
    aws_vpc_security_group_egress_rule.https,
    aws_iam_role_policy.sessions,
    aws_iam_role_policy.pull_images,
    aws_iam_role_policy.publish_keys,
  ]
}

# If the AWS machine under the server fails, move the server to a healthy one. It keeps its disks
# and address.
resource "aws_cloudwatch_metric_alarm" "recover" {
  alarm_name        = "samepins-server-recover"
  alarm_description = "AWS hardware failure: moves the server to another machine."

  namespace   = "AWS/EC2"
  metric_name = "StatusCheckFailed_System"
  dimensions  = { InstanceId = aws_instance.server.id }

  statistic           = "Maximum"
  comparison_operator = "GreaterThanThreshold"
  threshold           = 0
  period              = 60
  evaluation_periods  = 2

  alarm_actions = ["arn:aws:automate:eu-west-1:ec2:recover"]
}

# The server may use the full CPU only while it has credits; without them it runs at a fifth of its
# speed. At full speed it burns about 96 an hour, so when the email comes, about half an hour is left.
# A new server starts with none, so it sends one
# email in its first hours.
resource "aws_cloudwatch_metric_alarm" "cpu_credits" {
  alarm_name        = "samepins-cpu-credits"
  alarm_description = "Few CPU credits left: without them the server slows down. What to do: docs/infra/operations.md \"Incident runbook\". Normal in the first hours of a new server."

  namespace   = "AWS/EC2"
  metric_name = "CPUCreditBalance"
  dimensions  = { InstanceId = aws_instance.server.id }

  statistic           = "Minimum"
  comparison_operator = "LessThanThreshold"
  threshold           = 75
  period              = 300
  evaluation_periods  = 3

  alarm_actions = [aws_sns_topic.alerts.arn]
  ok_actions    = [aws_sns_topic.alerts.arn]
}
