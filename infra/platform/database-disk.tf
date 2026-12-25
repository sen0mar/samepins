# The database disk belongs to infra/data. This stack only plugs it into the server: destroying
# or replacing the server unplugs it and leaves its contents alone.
data "aws_ebs_volume" "database" {
  filter {
    name   = "tag:Name"
    values = ["samepins-database"]
  }
}

resource "aws_volume_attachment" "database" {
  volume_id   = data.aws_ebs_volume.database.id
  instance_id = aws_instance.server.id
  device_name = "/dev/sdf"

  # Postgres gets a clean stop before its disk goes away.
  stop_instance_before_detaching = true
}
