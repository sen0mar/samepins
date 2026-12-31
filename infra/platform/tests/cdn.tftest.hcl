mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "every_address_has_its_own_rule" {
  assert {
    condition = jsonencode([
      for b in aws_cloudfront_distribution.main.ordered_cache_behavior : [b.path_pattern, b.target_origin_id]
      ]) == jsonencode([
      ["/api/*", "server-api"],
      ["/assets/*", "site"],
      ["/photos/*/blur.webp", "photos"],
      ["/photos/*", "photos"],
      ["/cluster-identity/*", "site"],
      ["/tiles/*", "map-tiles"],
    ])
    error_message = "The first matching rule wins: keep this order and these origins (docs/infra/decisions-app.md \"Frontend\")."
  }

  assert {
    condition     = toset(aws_cloudfront_distribution.main.aliases) == toset(["samepins.com", "www.samepins.com"])
    error_message = "The site answers on samepins.com and www.samepins.com."
  }
}

run "api_answers_are_never_cached_and_never_replaced" {
  assert {
    condition = (
      local.behaviors["/api/*"].cache_policy_id == local.managed_policies.caching_disabled
      && length(local.behaviors["/api/*"].allowed_methods) == 7
    )
    error_message = "/api/* takes every method and is never cached."
  }

  assert {
    condition     = length(aws_cloudfront_distribution.main.custom_error_response) == 0
    error_message = "Error pages apply to the whole site: they would turn the API's JSON errors into HTML."
  }

  assert {
    condition = (
      aws_cloudfront_origin_request_policy.api.cookies_config[0].cookie_behavior == "all"
      && aws_cloudfront_origin_request_policy.api.query_strings_config[0].query_string_behavior == "all"
      && aws_cloudfront_origin_request_policy.api.headers_config[0].header_behavior == "allViewerAndWhitelistCloudFront"
      && toset(one(aws_cloudfront_origin_request_policy.api.headers_config[0].headers).items) == toset(["CloudFront-Viewer-Address", "CloudFront-Viewer-Country"])
    )
    error_message = "The API needs the visitor's cookies, query, headers, address and country."
  }
}

run "pages_are_the_same_for_every_visitor" {
  assert {
    condition = (
      aws_cloudfront_cache_policy.pages.parameters_in_cache_key_and_forwarded_to_origin[0].cookies_config[0].cookie_behavior == "none"
      && aws_cloudfront_cache_policy.pages.parameters_in_cache_key_and_forwarded_to_origin[0].headers_config[0].header_behavior == "none"
      && coalesce(aws_cloudfront_distribution.main.default_cache_behavior[0].origin_request_policy_id, "none") == "none"
    )
    error_message = "The web pod must never see a cookie: its pages are shared between visitors."
  }

  assert {
    condition = (
      aws_cloudfront_cache_policy.pages.min_ttl == 0
      && aws_cloudfront_cache_policy.pages.default_ttl == 0
    )
    error_message = "A page is cached only when it says so itself."
  }

  assert {
    condition = toset(one(aws_cloudfront_cache_policy.pages.parameters_in_cache_key_and_forwarded_to_origin[0].query_strings_config[0].query_strings).items) == toset([
      "budget", "country", "lengthMax", "lengthMin", "months", "sort", "styles",
    ])
    error_message = "Only the results filters count (docs/frontend/architecture.md \"Routes\")."
  }

  assert {
    condition     = [for h in aws_cloudfront_response_headers_policy.pages.remove_headers_config[0].items : h.header] == ["Set-Cookie"]
    error_message = "A cookie on a cached page would be handed to every visitor."
  }
}

run "pages_fall_back_to_back_soon" {
  assert {
    condition = (
      aws_cloudfront_distribution.main.default_cache_behavior[0].target_origin_id == "server-or-back-soon"
      && [for m in one(aws_cloudfront_distribution.main.origin_group).member : m.origin_id] == ["server-pages", "back-soon"]
      && toset(one(one(aws_cloudfront_distribution.main.origin_group).failover_criteria).status_codes) == toset([500, 502, 503, 504])
    )
    error_message = "When the server fails, pages come from the \"back soon\" function."
  }

  assert {
    condition = {
      for o in aws_cloudfront_distribution.main.origin : o.origin_id => o.custom_origin_config[0].origin_read_timeout * o.connection_attempts
      if startswith(o.origin_id, "server-")
      } == {
      server-api   = 60
      server-pages = 20
    }
    error_message = "A visitor waits 20 seconds at most for a page before \"back soon\"; slow API calls get longer."
  }

  assert {
    condition = (
      aws_lambda_function_url.back_soon.authorization_type == "AWS_IAM"
      && toset([for p in aws_lambda_permission.back_soon : p.action]) == toset(["lambda:InvokeFunction", "lambda:InvokeFunctionUrl"])
      && alltrue([for p in aws_lambda_permission.back_soon : p.principal == "cloudfront.amazonaws.com" && p.source_arn == aws_cloudfront_distribution.main.arn])
    )
    error_message = "Only our own CloudFront may call the function."
  }
}

run "a_photo_needs_a_link_that_we_signed" {
  assert {
    condition     = local.behaviors["/photos/*"].trusted_key_groups == tolist([aws_cloudfront_key_group.photos.id])
    error_message = "Buyers pay for photos: without this, anyone with an address opens them (docs/backend/overview.md \"Photo access\")."
  }

  assert {
    condition     = toset(aws_cloudfront_key_group.photos.items) == toset([aws_cloudfront_public_key.photos.id])
    error_message = "Only our own key signs."
  }

  assert {
    condition = [
      for path, rule in local.behaviors : path if startswith(path, "/photos/") && length(coalesce(rule.trusted_key_groups, [])) == 0
    ] == ["/photos/*/blur.webp"]
    error_message = "Only the blurred copies are for everyone."
  }
}

run "cluster_identity_is_plain_and_short_lived" {
  assert {
    condition = (
      local.behaviors["/cluster-identity/*"].viewer_protocol_policy == "https-only"
      && length(local.behaviors["/cluster-identity/*"].function_association) == 0
      && aws_cloudfront_cache_policy.cluster_identity.max_ttl == 60
    )
    error_message = "AWS reads the cluster's keys here: no redirect, and new keys must show within a minute."
  }
}

run "everything_travels_encrypted" {
  assert {
    condition = alltrue([
      for b in concat(aws_cloudfront_distribution.main.default_cache_behavior, aws_cloudfront_distribution.main.ordered_cache_behavior) :
      contains(["redirect-to-https", "https-only"], b.viewer_protocol_policy)
    ])
    error_message = "No address answers over plain HTTP."
  }

  assert {
    condition = (
      aws_cloudfront_distribution.main.viewer_certificate[0].minimum_protocol_version == "TLSv1.2_2021"
      && aws_acm_certificate.site.region == "us-east-1"
    )
    error_message = "CloudFront only takes certificates from us-east-1."
  }
}

run "server_can_tell_our_cloudfront_from_others" {
  assert {
    condition = toset([
      for o in aws_cloudfront_distribution.main.origin : o.origin_id
      if try(o.custom_origin_config[0].origin_mtls_config[0].client_certificate_arn, "") == data.aws_acm_certificate.origin_client.arn
      && o.custom_origin_config[0].origin_protocol_policy == "https-only"
      && o.domain_name == "origin.samepins.com"
    ]) == toset(["server-api", "server-pages"])
    error_message = "CloudFront shows our certificate to the server (docs/infra/security.md \"Network\")."
  }

  assert {
    condition     = alltrue([for o in aws_cloudfront_distribution.main.origin : length(o.custom_header) == 0])
    error_message = "A secret header would be readable in the state and in CloudFront's settings."
  }
}

run "private_origins_need_cloudfronts_signature" {
  assert {
    condition = alltrue([
      for o in aws_cloudfront_distribution.main.origin : o.origin_access_control_id != "" && o.origin_access_control_id != null
      if !startswith(o.origin_id, "server-")
    ])
    error_message = "The buckets and the function are private: CloudFront signs its requests."
  }

  assert {
    condition     = alltrue([for c in aws_cloudfront_origin_access_control.this : c.signing_behavior == "always"])
    error_message = "Every request to a private origin is signed."
  }
}

run "busy_months_are_noticed_early" {
  assert {
    condition = {
      for name, a in aws_cloudwatch_metric_alarm.requests : name => a.threshold
      } == {
      warning = 1166666
      urgent  = 1866666
    }
    error_message = "7 days on pace for 5 and 8 million requests a month (docs/infra/security.md \"Detection & audit\")."
  }

  assert {
    condition = alltrue([
      for a in aws_cloudwatch_metric_alarm.requests :
      a.region == "us-east-1" && a.period == 604800 && a.dimensions["Region"] == "Global" && a.alarm_actions == toset([aws_sns_topic.traffic.arn])
    ])
    error_message = "CloudFront's numbers live in us-east-1, and an alarm must reach someone."
  }
}

run "waf_is_off_and_costs_nothing" {
  assert {
    condition     = length(aws_wafv2_web_acl.flood) == 0 && coalesce(aws_cloudfront_distribution.main.web_acl_id, "none") == "none"
    error_message = "The WAF costs $5-7 a month: off unless we are being flooded."
  }
}

run "waf_switch_limits_each_visitor" {
  variables {
    enable_waf = true
  }

  assert {
    condition = (
      aws_cloudfront_distribution.main.web_acl_id == aws_wafv2_web_acl.flood[0].arn
      && aws_wafv2_web_acl.flood[0].scope == "CLOUDFRONT"
      && aws_wafv2_web_acl.flood[0].region == "us-east-1"
    )
    error_message = "enable_waf = true must protect the site."
  }

  assert {
    condition = (
      length(one(aws_wafv2_web_acl.flood[0].rule).action[0].block) == 1
      && one(aws_wafv2_web_acl.flood[0].rule).statement[0].rate_based_statement[0].limit == 1000
      && one(aws_wafv2_web_acl.flood[0].rule).statement[0].rate_based_statement[0].aggregate_key_type == "IP"
    )
    error_message = "An address that asks more than 1,000 times in 5 minutes is blocked."
  }
}
