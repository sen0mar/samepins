terraform {
  required_version = "~> 1.17.3"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "6.75.0"
    }
  }

  # The bucket is created by this same stack (state-bucket.tf): infra/README.md "First run".
  backend "s3" {
    bucket       = "samepins-tfstate"
    key          = "bootstrap.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }
}

provider "aws" {
  region = "eu-west-1"

  default_tags {
    tags = {
      Project   = "samepins"
      ManagedBy = "terraform"
      Stack     = "bootstrap"
    }
  }
}
