# Terraform's memory of what it built, one file per stack. Old versions are kept so a broken
# state can be put back.
module "state_bucket" {
  source = "../modules/private-bucket"

  name       = "samepins-tfstate"
  versioning = { keep_old_versions_days = 90 }
}
