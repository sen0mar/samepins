# A copy of the whole database disk every night, made by AWS itself (Data Lifecycle Manager), so it
# doesn't depend on the server. The second layer next to the dumps (docs/infra/decisions-platform.md
# "Backups"); how to restore one: infra/README.md "Restore the database".
locals {
  daily_snapshot_name = "${aws_ebs_volume.database.tags.Name}-daily"
}

resource "aws_dlm_lifecycle_policy" "database" {
  description        = "Daily copy of the database disk"
  execution_role_arn = aws_iam_role.snapshots.arn
  state              = "ENABLED"

  policy_details {
    resource_types = ["VOLUME"]
    target_tags    = { Name = aws_ebs_volume.database.tags.Name }

    schedule {
      name = "daily"

      # UTC, an hour after the dump. AWS starts within an hour of it.
      create_rule {
        interval      = 24
        interval_unit = "HOURS"
        times         = ["03:15"]
      }

      retain_rule {
        count = 7
      }

      tags_to_add = { Name = local.daily_snapshot_name }
    }
  }

  depends_on = [aws_iam_role_policy.snapshots]
}

resource "aws_iam_role" "snapshots" {
  name = "disk-snapshots"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "dlm.amazonaws.com" }
      Action    = "sts:AssumeRole"
      Condition = { StringEquals = { "aws:SourceAccount" = local.account_id } }
    }]
  })
}

# AWS's ready-made policy may delete and share every snapshot of the account. This one only deletes
# its own daily copies, so never the last copy AWS keeps of a deleted disk.
resource "aws_iam_role_policy" "snapshots" {
  name = "snapshots"
  role = aws_iam_role.snapshots.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect   = "Allow"
        Action   = ["ec2:DescribeSnapshots", "ec2:DescribeVolumes"]
        Resource = "*"
      },
      {
        Effect    = "Allow"
        Action    = "ec2:CreateSnapshot"
        Resource  = "arn:aws:ec2:eu-west-1:${local.account_id}:volume/*"
        Condition = { StringEquals = { "aws:ResourceTag/Name" = aws_ebs_volume.database.tags.Name } }
      },
      {
        Effect   = "Allow"
        Action   = ["ec2:CreateSnapshot", "ec2:CreateTags"]
        Resource = "arn:aws:ec2:eu-west-1::snapshot/*"
      },
      {
        Effect    = "Allow"
        Action    = "ec2:DeleteSnapshot"
        Resource  = "arn:aws:ec2:eu-west-1::snapshot/*"
        Condition = { StringEquals = { "aws:ResourceTag/Name" = local.daily_snapshot_name } }
      },
    ]
  })
}
