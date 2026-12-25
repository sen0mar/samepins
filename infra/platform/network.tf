# Our own private network, with one public subnet: no NAT gateway and no load balancer, which
# would cost more than everything else together (docs/infra/decisions-platform.md "Networking").
locals {
  # Clear of the ranges k3s uses inside the cluster (10.42.0.0/16 and 10.43.0.0/16).
  network_range = "10.10.0.0/16"
}

resource "aws_vpc" "main" {
  cidr_block           = local.network_range
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "samepins"
  }
}

# A disk can only be attached to a server in its own zone, so the disk decides the zone.
resource "aws_subnet" "public" {
  vpc_id            = aws_vpc.main.id
  cidr_block        = cidrsubnet(local.network_range, 8, 0)
  availability_zone = data.aws_ebs_volume.database.availability_zone

  tags = {
    Name = "samepins-public"
  }
}

resource "aws_internet_gateway" "main" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "samepins"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.main.id
  }

  tags = {
    Name = "samepins-public"
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}
