# The page visitors see when the server is down. A function, not a file in S3: CloudFront asks its
# second origin for the same path (/guides/…), and only a function can answer every path.
data "archive_file" "back_soon" {
  type        = "zip"
  output_path = "${path.module}/.terraform/back-soon.zip"

  dynamic "source" {
    for_each = toset(["back-soon.mjs", "back-soon.html"])

    content {
      filename = source.value
      content  = file("${path.module}/cdn/${source.value}")
    }
  }
}

#trivy:ignore:AVD-AWS-0066 Tracing a fixed page adds nothing.
resource "aws_lambda_function" "back_soon" {
  function_name = "samepins-back-soon"
  description   = "The page visitors see when the server is down"
  role          = aws_iam_role.back_soon.arn

  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "back-soon.handler"
  filename         = data.archive_file.back_soon.output_path
  source_code_hash = data.archive_file.back_soon.output_base64sha256

  memory_size = 128
  timeout     = 3
}

# No rights at all, not even writing logs: it only returns a page.
resource "aws_iam_role" "back_soon" {
  name                 = "back-soon"
  permissions_boundary = local.role_limit

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "lambda.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_lambda_function_url" "back_soon" {
  function_name      = aws_lambda_function.back_soon.function_name
  authorization_type = "AWS_IAM"
}

# AWS asks for both permissions.
resource "aws_lambda_permission" "back_soon" {
  for_each = {
    "lambda:InvokeFunctionUrl" = { function_url_auth_type = "AWS_IAM" }
    "lambda:InvokeFunction"    = { invoked_via_function_url = true }
  }

  statement_id  = "cloudfront-${replace(each.key, "lambda:", "")}"
  function_name = aws_lambda_function.back_soon.function_name
  action        = each.key
  principal     = "cloudfront.amazonaws.com"
  source_arn    = aws_cloudfront_distribution.main.arn

  function_url_auth_type   = try(each.value.function_url_auth_type, null)
  invoked_via_function_url = try(each.value.invoked_via_function_url, null)
}
