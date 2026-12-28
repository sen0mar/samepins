export interface LimitOptions {
  most: number;
  everyMs: number;
  now?: () => number;
}

export const createLimit: (options: LimitOptions) => (error: string) => boolean = () => () => true;
