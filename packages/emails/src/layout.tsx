/** @jsxRuntime automatic */
import type { Language } from '@samepins/shared';
import type { ReactNode } from 'react';
import { Body, Container, Head, Heading, Hr, Html, Preview, Text } from 'react-email';
import { styles } from './styles';

interface LayoutProps {
  language: Language;
  heading: string;
  footer: string;
  children: ReactNode;
}

/** The frame of every email: our name, a heading, the text, and why someone gets it. */
export function Layout({ language, heading, footer, children }: LayoutProps) {
  return (
    <Html lang={language}>
      <Head />
      <Preview>{heading}</Preview>
      <Body style={styles.body}>
        <Container style={styles.card}>
          <Text style={styles.brand}>Samepins</Text>
          <Heading as="h1" style={styles.heading}>
            {heading}
          </Heading>

          {children}

          <Hr style={styles.line} />
          <Text style={styles.footer}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}
