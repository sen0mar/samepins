export interface ResetPasswordCardProps {
  /** From the emailed link. */
  token: string | null;
  signInPath: string;
  /** Where a new link can be asked for. */
  forgotPath: string;
}

export function ResetPasswordCard(props: ResetPasswordCardProps): null {
  throw new Error(`not implemented: ${Object.keys(props).join()}`);
}
