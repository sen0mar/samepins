mock_provider "aws" {
  source = "./tests/mocks"
}

variables {
  alert_email = "someone@example.com"
}

run "mailboxes_can_check_that_an_email_is_ours" {
  assert {
    condition = (
      aws_sesv2_email_identity.domain.email_identity == "samepins.com"
      && aws_sesv2_email_identity.domain.dkim_signing_attributes[0].next_signing_key_length == "RSA_2048_BIT"
    )
    error_message = "SES signs every email of samepins.com (DKIM), with a 2048-bit key."
  }

  assert {
    condition = [for r in aws_route53_record.dkim : [r.name, r.type, tolist(r.records)[0]]] == [
      for token in ["one", "two", "three"] :
      ["${token}._domainkey.samepins.com", "CNAME", "${token}.dkim.amazonses.com"]
    ]
    error_message = "Mailboxes find the three public keys of the signature in our DNS."
  }

  assert {
    condition     = aws_route53_record.dmarc.name == "_dmarc.samepins.com" && one(aws_route53_record.dmarc.records) == "v=DMARC1; p=reject"
    error_message = "Mailboxes refuse an email that says samepins.com and isn't from us."
  }
}

run "only_ses_sends_for_us" {
  assert {
    condition = (
      aws_sesv2_email_identity_mail_from_attributes.domain.mail_from_domain == "mail.samepins.com"
      && one(aws_route53_record.bounces.records) == "10 feedback-smtp.eu-west-1.amazonses.com"
    )
    error_message = "Bounces go to SES, through a name of our own."
  }

  assert {
    condition = { for r in aws_route53_record.senders : r.name => one(r.records) } == {
      "mail.samepins.com" = "v=spf1 include:amazonses.com -all"
      "samepins.com"      = "v=spf1 -all"
    }
    error_message = "SPF: SES sends as mail.samepins.com, and nobody as samepins.com itself."
  }
}

run "a_dead_address_is_not_tried_twice" {
  assert {
    condition = (
      aws_sesv2_configuration_set.main.configuration_set_name == "samepins"
      && toset(aws_sesv2_configuration_set.main.suppression_options[0].suppressed_reasons) == toset(["BOUNCE", "COMPLAINT"])
    )
    error_message = "AWS stops accounts that keep writing to addresses that bounce or complain."
  }

  assert {
    condition     = aws_sesv2_configuration_set.main.delivery_options[0].tls_policy == "REQUIRE"
    error_message = "A code never travels unencrypted."
  }
}
