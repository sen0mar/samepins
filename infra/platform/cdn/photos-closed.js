// CloudFront Function: refuses every photo. Photos are paid content: signed links replace this
// (docs/infra/decisions-app.md "Photos").
function handler() {
  return { statusCode: 403, statusDescription: 'Forbidden' };
}
