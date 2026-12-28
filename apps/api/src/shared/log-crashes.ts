import { createLogger } from './logger';

// For an error that nothing caught, also in a promise. Node would print it itself, with the values
// of a failed query in it. Each program imports this file first, before anything can fail.
process.on('uncaughtException', (error) => {
  createLogger('info').fatal({ err: error }, 'crashed');
  process.exit(1);
});
