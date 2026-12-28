export type Where = Partial<Record<'route' | 'requestId', string>>;

export interface ErrorTrackerOptions {
  dsn: string | undefined;
  release: string | undefined;
  part: string;
  clean?: (error: unknown) => unknown;
}

export interface ErrorTracker {
  report: (error: unknown, where?: Where) => void;
  reportLast: (error: unknown, where?: Where) => Promise<void>;
}

export const createErrorTracker: (options: ErrorTrackerOptions) => ErrorTracker | undefined = () =>
  undefined;
