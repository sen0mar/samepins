/** @jsxRuntime automatic */
import type { Resources } from '@samepins/i18n';
import type { Language } from '@samepins/shared';
import { Text } from 'react-email';
import { Layout } from './layout';
import { styles } from './styles';

interface PasswordChangedProps {
  language: Language;
  texts: Resources['emails'];
}

/** So the owner finds out if somebody else did it. No link: this email could be faked. */
export function PasswordChanged({ language, texts }: PasswordChangedProps) {
  const { heading, intro, notYou, footer } = texts.passwordChanged;

  return (
    <Layout language={language} heading={heading} footer={footer}>
      <Text style={styles.paragraph}>{intro}</Text>
      <Text style={styles.paragraph}>{notYou}</Text>
    </Layout>
  );
}
