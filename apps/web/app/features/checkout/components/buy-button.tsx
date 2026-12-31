import { useTranslation } from 'react-i18next';
import { Button, type ButtonProps } from '~/components/ui/button';
import { useBuySheet } from '../hooks/use-buy-sheet';

/** Opens the buy sheet. It is the same for everyone: the sheet says who can't buy, and why. */
export function BuyButton({ size }: Pick<ButtonProps, 'size'>) {
  const { t } = useTranslation('preview');
  const { open } = useBuySheet();

  return (
    <Button size={size} aria-haspopup="dialog" onClick={open}>
      {t('price.buy')}
    </Button>
  );
}
