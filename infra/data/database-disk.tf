# The database lives on its own disk, so the server can be replaced without touching the data.
# A disk belongs to one availability zone: the server must run in the same one.
resource "aws_ebs_volume" "database" {
  availability_zone = "eu-west-1a"
  type              = "gp3"
  size              = 10
  encrypted         = true
  final_snapshot    = true

  tags = {
    Name = "samepins-database"
  }

  lifecycle {
    prevent_destroy = true
  }
}
