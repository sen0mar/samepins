mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "only_our_cloudfront_calls_the_released_version" {
  assert {
    condition = (
      aws_lambda_alias.map_tiles.name == "live"
      && aws_lambda_function_url.map_tiles.qualifier == "live"
      && alltrue([for p in aws_lambda_permission.map_tiles : p.qualifier == "live"])
    )
    error_message = "CloudFront calls `live`, which only a release moves: a new version changes nothing by itself."
  }

  assert {
    condition = (
      aws_lambda_function_url.map_tiles.authorization_type == "AWS_IAM"
      && toset([for p in aws_lambda_permission.map_tiles : p.action]) == toset(["lambda:InvokeFunction", "lambda:InvokeFunctionUrl"])
      && alltrue([for p in aws_lambda_permission.map_tiles : p.principal == "cloudfront.amazonaws.com" && p.source_arn == aws_cloudfront_distribution.main.arn])
    )
    error_message = "Only our own CloudFront may call the function: each call costs money."
  }
}

run "it_reads_the_world_map_and_nothing_else" {
  assert {
    condition = jsonencode(jsondecode(aws_iam_role_policy.map_tiles.policy).Statement) == jsonencode([{
      Action   = "s3:GetObject"
      Effect   = "Allow"
      Resource = "arn:aws:s3:::samepins-map/*.pmtiles"
    }])
    error_message = "docs/infra/security.md \"Machines\": read the world map file only."
  }

  assert {
    condition     = endswith(aws_iam_role.map_tiles.permissions_boundary, ":policy/ci-limits")
    error_message = "Every role that GitHub makes carries the limit."
  }

  assert {
    condition     = one(aws_lambda_function.map_tiles.environment).variables == tomap({ MAP_BUCKET = "samepins-map" })
    error_message = "It must look in the bucket that its role may read."
  }
}

run "one_copy_per_tile" {
  assert {
    condition = (
      local.behaviors["/tiles/*"].cache_policy_id == local.managed_policies.caching_optimized
      && coalesce(local.behaviors["/tiles/*"].origin_request_policy_id, "none") == "none"
    )
    error_message = "A tile is the same for everybody: no cookie, header or query may make a second copy, or reach the function."
  }
}
