import { Writable } from 'node:stream';

/** A stream for a JSON logger, and the lines written to it. */
export interface CapturedLines<Line> {
  lines: Line[];
  stream: Writable;
}

export function captureLines<Line>(): CapturedLines<Line> {
  const lines: Line[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(JSON.parse(chunk.toString()) as Line);
      done();
    },
  });

  return { lines, stream };
}
