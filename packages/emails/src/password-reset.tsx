/** @jsxRuntime automatic */
import type { Resources } from '@samepins/i18n';
import { RESET_LINK_MINUTES, type Language } from '@samepins/shared';
import { Button, Text } from 'react-email';
import { Layout } from './layout';
import { styles } from './styles';

interface PasswordResetProps {
  link: string;
  language: Language;
  texts: Resources['emails'];
}

export function PasswordReset({ link, language, texts }: PasswordResetProps) {
  const { heading, intro, button, expires, ignore } = texts.passwordReset;

  return (
    <Layout language={language} heading={heading} footer={texts.footer}>
      <Text style={styles.paragraph}>{intro}</Text>
      <Button href={link} style={styles.button}>
        {button}
      </Button>
      <Text style={styles.paragraph}>
        {expires.replace('{{minutes}}', String(RESET_LINK_MINUTES))}
      </Text>
      <Text style={styles.paragraph}>{ignore}</Text>
    </Layout>
  );
}
