# What CloudFront remembers, passes on and changes, per kind of address (used in cdn.tf).

# Pages say themselves how long they may be kept (`s-maxage`); without that they aren't. The web
# pod never sees a cookie or a visitor's header, so it can't write anything personal in a page.
resource "aws_cloudfront_cache_policy" "pages" {
  name        = "samepins-pages"
  comment     = "One copy per path and results filter"
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 31536000

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true

    cookies_config {
      cookie_behavior = "none"
    }

    headers_config {
      header_behavior = "none"
    }

    query_strings_config {
      query_string_behavior = "whitelist"

      # The results filters: docs/frontend/architecture.md "Routes".
      query_strings {
        items = ["budget", "country", "lengthMax", "lengthMin", "months", "sort", "styles"]
      }
    }
  }
}

# A replaced server makes new keys: they must show within a minute.
resource "aws_cloudfront_cache_policy" "cluster_identity" {
  name        = "samepins-cluster-identity"
  comment     = "One minute"
  min_ttl     = 0
  default_ttl = 60
  max_ttl     = 60

  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config {
      cookie_behavior = "none"
    }

    headers_config {
      header_behavior = "none"
    }

    query_strings_config {
      query_string_behavior = "none"
    }
  }
}

# The API gets everything the visitor sent, plus their address and country, which CloudFront fills
# in itself: a visitor can't fake them.
resource "aws_cloudfront_origin_request_policy" "api" {
  name    = "samepins-api"
  comment = "Everything from the visitor, plus their address and country"

  cookies_config {
    cookie_behavior = "all"
  }

  headers_config {
    header_behavior = "allViewerAndWhitelistCloudFront"

    headers {
      items = ["CloudFront-Viewer-Address", "CloudFront-Viewer-Country"]
    }
  }

  query_strings_config {
    query_string_behavior = "all"
  }
}

# A cookie on a cached page would be handed to every visitor.
resource "aws_cloudfront_response_headers_policy" "pages" {
  name    = "samepins-pages"
  comment = "Never a cookie on a shared page"

  remove_headers_config {
    items {
      header = "Set-Cookie"
    }
  }
}

resource "aws_cloudfront_response_headers_policy" "files" {
  name    = "samepins-files"
  comment = "Browsers must not guess a file's type"

  security_headers_config {
    content_type_options {
      override = true
    }
  }
}

resource "aws_cloudfront_function" "main_address" {
  name    = "samepins-main-address"
  comment = "www goes to samepins.com"
  runtime = "cloudfront-js-2.0"
  code    = file("${path.module}/cdn/main-address.js")
}

# No rule uses it any more: signed links took over (photo-links.tf). Delete it, its file and its test
# with the next change here. In the same apply AWS would refuse: Terraform deletes it before it lets go.
resource "aws_cloudfront_function" "photos_closed" {
  name    = "samepins-photos-closed"
  comment = "No photos until signed links exist"
  runtime = "cloudfront-js-2.0"
  code    = file("${path.module}/cdn/photos-closed.js")
}
