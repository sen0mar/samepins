# The function that cuts map tiles out of the world map (docs/infra/decisions-app.md "Maps"). Its code
# is lambdas/tiles: a build publishes a version, and a release moves `live` to it
# (docs/infra/ci-cd.md "Lambdas"). So Terraform only brings a first version, and ignores the code
# after that. A change of the settings below also needs a release to go live.
data "archive_file" "map_tiles_first_version" {
  type        = "zip"
  output_path = "${path.module}/.terraform/map-tiles-first-version.zip"

  source {
    filename = "index.mjs"
    content  = "export const handler = async () => ({ statusCode: 503, headers: { 'cache-control': 'no-store' } });\n"
  }
}

#trivy:ignore:AVD-AWS-0066 Tracing one read from S3 adds nothing.
resource "aws_lambda_function" "map_tiles" {
  function_name = "samepins-map-tiles"
  description   = "Cuts map tiles out of the world map"
  role          = aws_iam_role.map_tiles.arn

  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.map_tiles_first_version.output_path
  source_code_hash = data.archive_file.map_tiles_first_version.output_base64sha256
  publish          = true

  # Protomaps' own advice: less memory also means less processor, and slower tiles.
  memory_size = 512
  timeout     = 10

  environment {
    variables = { MAP_BUCKET = local.map_bucket }
  }

  lifecycle {
    ignore_changes = [filename, source_code_hash]
  }
}

resource "aws_lambda_alias" "map_tiles" {
  name             = "live"
  description      = "What CloudFront calls. A release moves it."
  function_name    = aws_lambda_function.map_tiles.function_name
  function_version = aws_lambda_function.map_tiles.version

  lifecycle {
    ignore_changes = [function_version]
  }
}

locals {
  # Made by infra/data.
  map_bucket = "samepins-map"

  lambda_trust = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })

  # AWS asks for both permissions before CloudFront may call a function.
  calls_from_cloudfront = {
    "lambda:InvokeFunctionUrl" = { function_url_auth_type = "AWS_IAM" }
    "lambda:InvokeFunction"    = { invoked_via_function_url = true }
  }
}

resource "aws_iam_role" "map_tiles" {
  name                 = "map-tiles"
  permissions_boundary = local.role_limit
  assume_role_policy   = local.lambda_trust
}

# No logs: AWS counts its calls and failures without any right.
resource "aws_iam_role_policy" "map_tiles" {
  name = "rights"
  role = aws_iam_role.map_tiles.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "s3:GetObject"
      Resource = "arn:aws:s3:::${local.map_bucket}/*.pmtiles"
    }]
  })
}

resource "aws_lambda_function_url" "map_tiles" {
  function_name      = aws_lambda_function.map_tiles.function_name
  qualifier          = aws_lambda_alias.map_tiles.name
  authorization_type = "AWS_IAM"
}

resource "aws_lambda_permission" "map_tiles" {
  for_each = local.calls_from_cloudfront

  statement_id  = "cloudfront-${replace(each.key, "lambda:", "")}"
  function_name = aws_lambda_function.map_tiles.function_name
  qualifier     = aws_lambda_alias.map_tiles.name
  action        = each.key
  principal     = "cloudfront.amazonaws.com"
  source_arn    = aws_cloudfront_distribution.main.arn

  function_url_auth_type   = try(each.value.function_url_auth_type, null)
  invoked_via_function_url = try(each.value.invoked_via_function_url, null)
}
