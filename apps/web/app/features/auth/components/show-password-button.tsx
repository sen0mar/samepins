import { useTranslation } from 'react-i18next';
import { Button } from '~/components/ui/button';

export interface ShowPasswordButtonProps {
  visible: boolean;
  onChange: (visible: boolean) => void;
}

export function ShowPasswordButton({ visible, onChange }: ShowPasswordButtonProps) {
  const { t } = useTranslation('auth');

  return (
    <Button
      type="button"
      variant="ghost"
      size="compact"
      className="-ml-3"
      onClick={() => {
        onChange(!visible);
      }}
    >
      {visible ? t('password.hide') : t('password.show')}
    </Button>
  );
}
