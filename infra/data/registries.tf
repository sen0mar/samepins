# One registry per container image we build. Retention: docs/infra/ci-cd.md "Versions and image
# retention".
resource "aws_ecr_repository" "this" {
  for_each = toset(["api", "postgres", "web"])

  name                 = "samepins/${each.value}"
  image_tag_mutability = "IMMUTABLE"

  image_scanning_configuration {
    scan_on_push = true
  }

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_ecr_lifecycle_policy" "this" {
  for_each = aws_ecr_repository.this

  repository = each.value.name

  # An image that matches rule 1 is never touched by rule 2, so released images only go when ten
  # newer ones exist.
  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep the last 10 released images"
        selection = {
          tagStatus      = "tagged"
          tagPatternList = ["release-*"]
          countType      = "imageCountMoreThan"
          countNumber    = 10
        }
        action = { type = "expire" }
      },
      {
        rulePriority = 2
        description  = "Delete never-released images after 14 days"
        selection = {
          tagStatus   = "any"
          countType   = "sinceImagePushed"
          countUnit   = "days"
          countNumber = 14
        }
        action = { type = "expire" }
      },
    ]
  })
}
