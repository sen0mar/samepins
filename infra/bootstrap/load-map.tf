# What the workflow "World map" may do (docs/infra/security.md "Machines"): add a world map, and the
# letters and icons drawn on it. Never replace or delete one: the live site already uses them.
locals {
  world_maps = "arn:aws:s3:::samepins-map/*.pmtiles"
}

resource "aws_iam_role_policy" "load_map" {
  name = "load-map"
  role = aws_iam_role.github["gh-map"].name

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      # A world map goes up in about 2,000 parts. AWS can only ask "does it exist already?" for the
      # request that puts them together (the next line), not for each part.
      {
        Sid       = "SendParts"
        Effect    = "Allow"
        Action    = "s3:PutObject"
        Resource  = local.world_maps
        Condition = { Bool = { "s3:ObjectCreationOperation" = "false" } }
      },
      {
        Sid       = "AddFiles"
        Effect    = "Allow"
        Action    = "s3:PutObject"
        Resource  = [local.world_maps, "arn:aws:s3:::samepins-site/assets/map/*"]
        Condition = { Null = { "s3:if-none-match" = "false" } }
      },

      # To continue where an earlier run stopped, and to see that a map is there already.
      {
        Sid      = "SeeWhatIsThere"
        Effect   = "Allow"
        Action   = ["s3:GetObject", "s3:ListMultipartUploadParts"]
        Resource = local.world_maps
      },
      {
        Sid      = "SeeWhichMaps"
        Effect   = "Allow"
        Action   = ["s3:ListBucket", "s3:ListBucketMultipartUploads"]
        Resource = "arn:aws:s3:::samepins-map"
      },
    ]
  })
}
