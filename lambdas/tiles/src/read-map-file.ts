import { GetObjectCommand, S3ServiceException } from '@aws-sdk/client-s3';

/** A piece of a file, in bytes. */
interface Piece {
  offset: number;
  length: number;
}

/** A piece of a world map, or null if there is no such map. */
export type ReadBytes = (name: string, piece: Piece) => Promise<Uint8Array | null>;

interface Bucket {
  client: {
    send: (
      command: GetObjectCommand,
    ) => Promise<{ Body?: { transformToByteArray: () => Promise<Uint8Array> } | undefined }>;
  };
  bucket: string;
}

/** What S3 says about a missing file. AccessDenied: our role may not list what the bucket holds. */
const MISSING = ['AccessDenied', 'NoSuchKey'];

/** Reads pieces of a world map in S3: the file is over 100 GB, a tile a few KB. */
export function readMapFile({ client, bucket }: Bucket): ReadBytes {
  return async (name, { offset, length }) => {
    const range = `bytes=${String(offset)}-${String(offset + length - 1)}`;

    try {
      const answer = await client.send(
        new GetObjectCommand({ Bucket: bucket, Key: name, Range: range }),
      );

      if (!answer.Body) throw new Error(`S3 sent nothing for ${name}, ${range}`);

      return await answer.Body.transformToByteArray();
    } catch (error) {
      if (error instanceof S3ServiceException && MISSING.includes(error.name)) return null;

      throw error;
    }
  };
}
