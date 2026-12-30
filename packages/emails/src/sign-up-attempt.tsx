/** @jsxRuntime automatic */
import type { Resources } from '@samepins/i18n';
import type { Language } from '@samepins/shared';
import { Text } from 'react-email';
import { Layout } from './layout';
import { styles } from './styles';

interface SignUpAttemptProps {
  language: Language;
  texts: Resources['emails'];
}

/** For an address that has an account already: the sign-up page itself never says so. */
export function SignUpAttempt({ language, texts }: SignUpAttemptProps) {
  const { heading, intro, wasYou, ignore } = texts.signUpAttempt;

  return (
    <Layout language={language} heading={heading} footer={texts.footer}>
      <Text style={styles.paragraph}>{intro}</Text>
      <Text style={styles.paragraph}>{wasYou}</Text>
      <Text style={styles.paragraph}>{ignore}</Text>
    </Layout>
  );
}
