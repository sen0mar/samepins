import type { EmailContent, RenderedEmail } from '@samepins/emails';
import type { Language } from '@samepins/shared';

/** Loaded with the first email only: it takes about 14 MB, and most pods never send one. */
export async function write(content: EmailContent, language: Language): Promise<RenderedEmail> {
  const { renderEmail } = await import('@samepins/emails');

  return renderEmail(content, language);
}
