/** @jsxRuntime automatic */
import type { Resources } from '@samepins/i18n';
import { VERIFICATION_CODE, type Language } from '@samepins/shared';
import { Text } from 'react-email';
import { Layout } from './layout';
import { styles } from './styles';

interface VerificationCodeProps {
  code: string;
  language: Language;
  texts: Resources['emails'];
}

export function VerificationCode({ code, language, texts }: VerificationCodeProps) {
  const { heading, intro, expires, ignore } = texts.verificationCode;

  return (
    <Layout language={language} heading={heading} footer={texts.footer}>
      <Text style={styles.paragraph}>{intro}</Text>
      <Text style={styles.code}>{code}</Text>
      <Text style={styles.paragraph}>
        {expires.replace('{{minutes}}', String(VERIFICATION_CODE.minutes))}
      </Text>
      <Text style={styles.paragraph}>{ignore}</Text>
    </Layout>
  );
}
