# CloudFront: every visitor's way in (docs/infra/decisions-app.md "Frontend"). It answers from its
# own copies where it may, and passes the rest to the server or to a private bucket.
locals {
  # AWS's ready-made cache rules, the same IDs in every account.
  managed_policies = {
    caching_disabled  = "4135ea2d-6df8-44a3-9df3-4b5a84be39ad"
    caching_optimized = "658327ea-f89d-4fab-a63d-7e88639e58f6"
  }

  read_only   = ["GET", "HEAD"]
  all_methods = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]

  # The first match wins. Everything else is a page: `default_cache_behavior`.
  address_rules = [
    {
      path                     = "/api/*"
      origin                   = "server-api"
      methods                  = local.all_methods
      cache_policy_id          = local.managed_policies.caching_disabled
      origin_request_policy_id = aws_cloudfront_origin_request_policy.api.id
      http                     = "https-only"
    },
    {
      path                       = "/assets/*"
      origin                     = "site"
      cache_policy_id            = local.managed_policies.caching_optimized
      response_headers_policy_id = aws_cloudfront_response_headers_policy.files.id
    },
    {
      # The blurred copies are for everyone: they show nothing of what buyers pay for.
      path                       = "/photos/*/blur.webp"
      origin                     = "photos"
      cache_policy_id            = local.managed_policies.caching_optimized
      response_headers_policy_id = aws_cloudfront_response_headers_policy.files.id
    },
    {
      # Every other photo needs a link that the API signed (photo-links.tf). CloudFront checks it
      # before it looks for its own copy, and keeps one copy whatever the signature.
      path                       = "/photos/*"
      origin                     = "photos"
      cache_policy_id            = local.managed_policies.caching_optimized
      response_headers_policy_id = aws_cloudfront_response_headers_policy.files.id
      trusted_key_groups         = [aws_cloudfront_key_group.photos.id]
    },
    {
      # AWS reads the cluster's public keys here to trust its pods (docs/infra/security.md).
      path                       = "/cluster-identity/*"
      origin                     = "site"
      cache_policy_id            = aws_cloudfront_cache_policy.cluster_identity.id
      response_headers_policy_id = aws_cloudfront_response_headers_policy.files.id
      http                       = "https-only"
    },
    {
      # The map. The function says how long a tile may be kept (lambdas/tiles).
      path                       = "/tiles/*"
      origin                     = "map-tiles"
      cache_policy_id            = local.managed_policies.caching_optimized
      response_headers_policy_id = aws_cloudfront_response_headers_policy.files.id
    },
  ]

  # Our Lambdas that CloudFront calls, by their own address.
  function_origins = {
    back-soon = aws_lambda_function_url.back_soon.function_url
    map-tiles = aws_lambda_function_url.map_tiles.function_url
  }

  # For the tests.
  # tflint-ignore: terraform_unused_declarations
  behaviors = { for b in aws_cloudfront_distribution.main.ordered_cache_behavior : b.path_pattern => b }
}

#trivy:ignore:AVD-AWS-0010 Access logs would store visitors' addresses. The server logs what we need.
#trivy:ignore:AVD-AWS-0011 The WAF costs $5-7 a month: `enable_waf` turns it on during a bot flood.
resource "aws_cloudfront_distribution" "main" {
  comment         = "samepins.com"
  enabled         = true
  is_ipv6_enabled = true
  http_version    = "http2and3"
  aliases         = local.site_names
  web_acl_id      = one(aws_wafv2_web_acl.flood[*].arn)

  # Europe and North America: buyers are in the EU. Everyone else is served from there.
  price_class = "PriceClass_100"

  # The server, twice: a page gives up sooner than an API call, to show "back soon".
  dynamic "origin" {
    for_each = { server-api = 30, server-pages = 10 }

    content {
      origin_id           = origin.key
      domain_name         = aws_route53_record.origin.name
      connection_attempts = 2
      connection_timeout  = 4

      custom_origin_config {
        http_port                = 80
        https_port               = 443
        origin_protocol_policy   = "https-only"
        origin_ssl_protocols     = ["TLSv1.2"]
        origin_keepalive_timeout = 60
        origin_read_timeout      = origin.value

        origin_mtls_config {
          client_certificate_arn = data.aws_acm_certificate.origin_client.arn
        }
      }
    }
  }

  dynamic "origin" {
    for_each = local.bucket_origins

    content {
      origin_id                = origin.key
      domain_name              = origin.value
      origin_access_control_id = aws_cloudfront_origin_access_control.this["s3"].id
    }
  }

  dynamic "origin" {
    for_each = local.function_origins

    content {
      origin_id                = origin.key
      domain_name              = trimsuffix(trimprefix(origin.value, "https://"), "/")
      origin_access_control_id = aws_cloudfront_origin_access_control.this["lambda"].id

      custom_origin_config {
        http_port              = 80
        https_port             = 443
        origin_protocol_policy = "https-only"
        origin_ssl_protocols   = ["TLSv1.2"]
      }
    }
  }

  # Only for pages. /api/* goes straight to the server, so its errors reach the app as they are.
  origin_group {
    origin_id = "server-or-back-soon"

    failover_criteria {
      status_codes = [500, 502, 503, 504]
    }

    member {
      origin_id = "server-pages"
    }

    member {
      origin_id = "back-soon"
    }
  }

  # Pages.
  default_cache_behavior {
    target_origin_id           = "server-or-back-soon"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = local.read_only
    cached_methods             = local.read_only
    compress                   = true
    cache_policy_id            = aws_cloudfront_cache_policy.pages.id
    response_headers_policy_id = aws_cloudfront_response_headers_policy.pages.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.main_address.arn
    }
  }

  dynamic "ordered_cache_behavior" {
    for_each = local.address_rules
    iterator = rule

    content {
      path_pattern               = rule.value.path
      target_origin_id           = rule.value.origin
      viewer_protocol_policy     = try(rule.value.http, "redirect-to-https")
      allowed_methods            = try(rule.value.methods, local.read_only)
      cached_methods             = local.read_only
      compress                   = true
      cache_policy_id            = rule.value.cache_policy_id
      origin_request_policy_id   = try(rule.value.origin_request_policy_id, null)
      response_headers_policy_id = try(rule.value.response_headers_policy_id, null)
      trusted_key_groups         = try(rule.value.trusted_key_groups, null)
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    minimum_protocol_version = "TLSv1.2_2021"
    ssl_support_method       = "sni-only"
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
}

# The buckets and the functions are private: CloudFront signs its requests to them.
# Which folders it may read is in infra/data, because a bucket has one policy.
resource "aws_cloudfront_origin_access_control" "this" {
  for_each = toset(["s3", "lambda"])

  name                              = "samepins-${each.key}"
  origin_access_control_origin_type = each.key
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}

data "aws_s3_bucket" "origin" {
  for_each = toset(["site", "photos"])

  bucket = "samepins-${each.key}"
}

locals {
  bucket_origins = { for name, bucket in data.aws_s3_bucket.origin : name => bucket.bucket_regional_domain_name }
}
