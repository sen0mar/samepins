mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "aws_can_recognise_our_pods" {
  assert {
    condition = (
      aws_iam_openid_connect_provider.cluster.url == "https://samepins.com/cluster-identity"
      && toset(aws_iam_openid_connect_provider.cluster.client_id_list) == toset(["sts.amazonaws.com"])
    )
    error_message = "AWS trusts our cluster's address, the one written in every pod's token."
  }

  assert {
    condition = (
      aws_s3_object.cluster_identity.bucket == "samepins-site"
      && aws_s3_object.cluster_identity.key == "cluster-identity/.well-known/openid-configuration"
      && aws_s3_object.cluster_identity.content_type == "application/json"
    )
    error_message = "AWS looks for this file under the cluster's address."
  }

  assert {
    condition = jsondecode(aws_s3_object.cluster_identity.content) == {
      issuer                                = "https://samepins.com/cluster-identity"
      jwks_uri                              = "https://samepins.com/cluster-identity/jwks.json"
      response_types_supported              = ["id_token"]
      subject_types_supported               = ["public"]
      id_token_signing_alg_values_supported = ["RS256"]
      claims_supported                      = ["aud", "iat", "iss", "sub"]
    }
    error_message = "The six fields AWS requires, with the same address as the tokens."
  }
}

run "a_new_server_publishes_its_keys_and_nothing_else" {
  assert {
    condition = jsondecode(aws_iam_role_policy.publish_keys.policy).Statement == [{
      Effect   = "Allow"
      Action   = "s3:PutObject"
      Resource = "arn:aws:s3:::samepins-site/cluster-identity/jwks.json"
    }]
    error_message = "The server may write this one public file, not read, delete or list anything."
  }

  assert {
    condition     = strcontains(aws_instance.server.user_data, "s3://samepins-site/cluster-identity/jwks.json")
    error_message = "A new server makes new keys: without publishing them, no pod can use AWS."
  }
}

run "a_new_server_starts_flux" {
  assert {
    condition     = strcontains(aws_instance.server.user_data, "deploy/flux/system")
    error_message = "A new cluster is empty until Flux fills it."
  }
}
