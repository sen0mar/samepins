import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const BUCKET = 'samepins-map';

/** 2,000 parts as JSON are more than Node's 1 MB. */
const MOST_OUTPUT = 64 * 1024 * 1024;

async function runAws(args) {
  const { stdout } = await promisify(execFile)('aws', args, { maxBuffer: MOST_OUTPUT });

  return stdout;
}

/** The AWS CLI only sends files: this gives it one, and removes it right after. */
async function withFile(content, use) {
  const folder = await mkdtemp(path.join(tmpdir(), 'map-'));
  const file = path.join(folder, 'content');

  try {
    await writeFile(file, content);

    return await use(file);
  } finally {
    await rm(folder, { recursive: true });
  }
}

/**
 * The file of one world map in our bucket. It goes up in parts (S3's "multipart upload"): nothing
 * shows in the bucket until `finish` puts them together.
 */
export function mapBucket(version, run = runAws) {
  const key = `${version}.pmtiles`;

  const s3 = async (action, ...options) => {
    const target = ['--bucket', BUCKET, '--output', 'json'];
    const answer = await run(['s3api', action, ...target, ...options]);

    return answer ? JSON.parse(answer) : {};
  };

  return {
    async sizeOf() {
      try {
        return (await s3('head-object', '--key', key)).ContentLength;
      } catch (error) {
        if (String(error.stderr).includes('(404)')) return null;

        throw error;
      }
    },

    async findUnfinished() {
      const { Uploads = [] } = await s3('list-multipart-uploads', '--prefix', key);
      const newest = Uploads.sort((a, b) => b.Initiated.localeCompare(a.Initiated))[0];

      return newest ? { id: newest.UploadId, startedAt: new Date(newest.Initiated) } : null;
    },

    async listParts(id) {
      const { Parts = [] } = await s3('list-parts', '--key', key, '--upload-id', id);

      return new Map(Parts.map((part) => [part.PartNumber, { tag: part.ETag, size: part.Size }]));
    },

    async start() {
      const { UploadId } = await s3(
        ...['create-multipart-upload', '--key', key, '--storage-class', 'ONEZONE_IA'],
        ...['--checksum-algorithm', 'CRC64NVME', '--checksum-type', 'FULL_OBJECT'],
      );

      return { id: UploadId };
    },

    sendPart: (id, number, body) =>
      withFile(body, (file) =>
        s3(
          ...['upload-part', '--key', key, '--upload-id', id, '--part-number', String(number)],
          ...['--checksum-algorithm', 'CRC64NVME', '--body', file],
        ),
      ),

    /** `*`: never replace a map that is there. */
    finish: (id, parts) => {
      const Parts = parts.map(({ number, tag }) => ({ PartNumber: number, ETag: tag }));

      return withFile(JSON.stringify({ Parts }), (file) =>
        s3(
          ...['complete-multipart-upload', '--key', key, '--upload-id', id],
          ...['--if-none-match', '*', '--multipart-upload', `file://${file}`],
        ),
      );
    },
  };
}
