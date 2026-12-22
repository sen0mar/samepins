import { pino, type DestinationStream, type Logger } from 'pino';
import type { LogLevel } from './config';

export function createLogger(level: LogLevel, destination?: DestinationStream): Logger {
  throw new Error(`not implemented: ${level} ${typeof destination} ${typeof pino}`);
}
