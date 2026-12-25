# How AWS recognises our pods (docs/infra/security.md "Machines"). A pod's token names the address
# below. AWS reads two public files there: this one, always the same, and jwks.json, the public
# keys that prove a token is genuine. Every new server makes new keys and publishes them itself
# (server/setup.sh).
locals {
  # Where AWS reads both files (served by CloudFront from the site bucket). Tokens carry this
  # address, so it is set from the server's first start.
  cluster_identity_url = "https://${local.domain}/cluster-identity"

  # The site bucket belongs to infra/data.
  site_bucket       = "samepins-site"
  cluster_keys_file = "cluster-identity/jwks.json"
}

resource "aws_s3_object" "cluster_identity" {
  bucket       = local.site_bucket
  key          = "cluster-identity/.well-known/openid-configuration"
  content_type = "application/json"

  # Not a copy of the cluster's own version, which lacks the claims AWS asks for.
  content = jsonencode({
    issuer                                = local.cluster_identity_url
    jwks_uri                              = "https://${local.domain}/${local.cluster_keys_file}"
    response_types_supported              = ["id_token"]
    subject_types_supported               = ["public"]
    id_token_signing_alg_values_supported = ["RS256"]
    claims_supported                      = ["aud", "iat", "iss", "sub"]
  })
}

resource "aws_iam_openid_connect_provider" "cluster" {
  url            = local.cluster_identity_url
  client_id_list = ["sts.amazonaws.com"]

  depends_on = [aws_s3_object.cluster_identity]
}
