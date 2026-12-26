import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** A request the fake received. */
export interface FakeAwsRequest {
  method: string;
  path: string;
  headers: IncomingMessage['headers'];
  body: Buffer;
}

/** A stand-in for AWS's sign-in (STS) and file storage (S3), to test programs that call them. */
export interface FakeAws {
  /** Its address as seen from a test container. */
  containerUrl: string;
  requests: FakeAwsRequest[];
  /** From now on, S3 answers every upload with this status. */
  answerUploadsWith: (status: number) => void;
  stop: () => Promise<void>;
}

const CREDENTIALS = `<AssumeRoleWithWebIdentityResponse><AssumeRoleWithWebIdentityResult><Credentials>
  <AccessKeyId>FAKEKEY</AccessKeyId>
  <SecretAccessKey>fake/secret+key=</SecretAccessKey>
  <SessionToken>fake/session+token==</SessionToken>
</Credentials></AssumeRoleWithWebIdentityResult></AssumeRoleWithWebIdentityResponse>`;

export async function startFakeAws(): Promise<FakeAws> {
  const requests: FakeAwsRequest[] = [];
  let uploadStatus = 200;

  const server = createServer((request, response) => {
    void readBody(request).then((body) => {
      const { method = '', url = '', headers } = request;
      requests.push({ method, path: url, headers, body });

      if (method === 'POST') response.end(CREDENTIALS);
      else response.writeHead(uploadStatus).end();
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '0.0.0.0', resolve));
  const { port } = server.address() as AddressInfo;

  return {
    containerUrl: `http://host.docker.internal:${String(port)}`,
    requests,
    answerUploadsWith: (status) => {
      uploadStatus = status;
    },
    stop: () => close(server),
  };
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);

  return Buffer.concat(chunks);
}

function close(server: Server): Promise<void> {
  server.closeAllConnections();

  return new Promise((resolve) => {
    server.close(() => {
      resolve();
    });
  });
}
