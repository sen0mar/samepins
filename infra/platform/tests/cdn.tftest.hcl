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
      ["/api/*", "server"],
      ["/assets/*", "site"],
      ["/photos/*", "photos"],
      ["/cluster-identity/*", "site"],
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
      && [for m in one(aws_cloudfront_distribution.main.origin_group).member : m.origin_id] == ["server", "back-soon"]
      && toset(one(one(aws_cloudfront_distribution.main.origin_group).failover_criteria).status_codes) == toset([500, 502, 503, 504])
    )
    error_message = "When the server fails, pages come from the \"back soon\" function."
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

run "photos_stay_closed_until_signed_links_exist" {
  assert {
    condition     = one(local.behaviors["/photos/*"].function_association).function_arn == aws_cloudfront_function.photos_closed.arn
    error_message = "Buyers pay for photos: open this only with signed links (docs/infra/decisions-app.md \"Photos\")."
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
    condition = alltrue([
      for o in aws_cloudfront_distribution.main.origin :
      o.custom_origin_config[0].origin_mtls_config[0].client_certificate_arn == data.aws_acm_certificate.origin_client.arn
      && o.custom_origin_config[0].origin_protocol_policy == "https-only"
      if o.origin_id == "server"
    ])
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
      if o.origin_id != "server"
    ])
    error_message = "The buckets and the function are private: CloudFront signs its requests."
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
}
