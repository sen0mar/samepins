# Who may sign links to photos (docs/backend/overview.md "Photo access"). This is the public half: it
# only checks signatures. The private half is in SSM and nowhere else (infra/README.md "Photo links").
resource "aws_cloudfront_public_key" "photos" {
  name        = "samepins-photos"
  comment     = "Checks the links to photos that the API signs"
  encoded_key = file("${path.module}/cdn/photo-links-public-key.txt")
}

resource "aws_cloudfront_key_group" "photos" {
  name    = "samepins-photos"
  comment = "Whose links to photos CloudFront accepts"
  items   = [aws_cloudfront_public_key.photos.id]
}
