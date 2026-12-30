import type { ComponentProps } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { localizedPath } from '~/lib/i18n';

export interface ConsentFieldProps {
  id: string;
  accepted: boolean;
  /** The API is being told. */
  accepting: boolean;
  onChange: (ticked: boolean) => void;
}

/** "I'm 15 or older and accept the Terms": never ticked for the visitor. */
export function ConsentField({ id, accepted, accepting, onChange }: ConsentFieldProps) {
  const { t, i18n } = useTranslation('auth');

  return (
    <label htmlFor={id} className="flex min-h-11 items-center gap-3">
      <input
        id={id}
        type="checkbox"
        className="size-6 shrink-0 accent-primary"
        checked={accepted || accepting}
        disabled={accepting}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      <span>
        <Trans
          t={t}
          i18nKey="consent.label"
          components={{
            terms: <TermsLink href={localizedPath(i18n.language, '/legal/terms')} />,
          }}
        />
      </span>
    </label>
  );
}

/** In a new tab, so what was typed stays. Its words come from the translation. */
function TermsLink({ children, ...props }: ComponentProps<'a'>) {
  return (
    <a target="_blank" rel="noreferrer" className="font-semibold text-primary underline" {...props}>
      {children}
    </a>
  );
}
