// The Lambda that cuts map tiles out of the world map (docs/infra/decisions-app.md "Maps"). AWS runs
// `handler` for each request that CloudFront can't answer from its own copies.
import { S3Client } from '@aws-sdk/client-s3';
import { createHandler } from './handler';
import { readMapFile } from './read-map-file';

const bucket = process.env['MAP_BUCKET'];
if (!bucket) throw new Error('MAP_BUCKET is not set');

// S3 answers within milliseconds: better to ask again than to wait for a stuck connection.
const client = new S3Client({
  requestHandler: { connectionTimeout: 500, socketTimeout: 1000 },
});

export const handler = createHandler(readMapFile({ client, bucket }));
