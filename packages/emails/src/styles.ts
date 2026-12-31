import type { CSSProperties } from 'react';

// Light colours of design/README.md. Email programs can't read our CSS variables.
const COLORS = {
  background: '#FAF7F2',
  card: '#FFFFFF',
  text: '#16131F',
  quiet: '#5E5869',
  border: '#E4DDD2',
  primary: '#5132E6',
  soft: '#ECE7FB',
} as const;

const FONT = 'Arial, Helvetica, sans-serif';

const paragraph = { color: COLORS.text, fontSize: 16, lineHeight: '24px' } as const;

export const styles = {
  body: { backgroundColor: COLORS.background, fontFamily: FONT, margin: 0, padding: '24px 12px' },
  card: {
    backgroundColor: COLORS.card,
    border: `1px solid ${COLORS.border}`,
    borderRadius: 16,
    maxWidth: 480,
    padding: 24,
  },
  brand: { color: COLORS.primary, fontSize: 18, fontWeight: 700, margin: 0 },
  heading: { color: COLORS.text, fontSize: 24, lineHeight: '32px', margin: '16px 0' },
  paragraph,
  code: {
    backgroundColor: COLORS.soft,
    borderRadius: 12,
    color: COLORS.text,
    fontSize: 32,
    fontWeight: 700,
    letterSpacing: 8,
    lineHeight: '40px',
    padding: '16px 0',
    textAlign: 'center',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 999,
    color: COLORS.card,
    display: 'inline-block',
    fontSize: 16,
    fontWeight: 700,
    padding: '14px 24px',
    textDecoration: 'none',
  },
  label: { color: COLORS.quiet, fontSize: 14, padding: '6px 12px 6px 0', verticalAlign: 'top' },
  value: { color: COLORS.text, fontSize: 16, padding: '6px 0', textAlign: 'right' },
  total: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: 700,
    padding: '6px 0',
    textAlign: 'right',
  },
  note: { color: COLORS.quiet, fontSize: 14, lineHeight: '22px' },
  line: { borderColor: COLORS.border, margin: '24px 0 16px' },
  footer: { color: COLORS.quiet, fontSize: 13, lineHeight: '20px', margin: 0 },
} satisfies Record<string, CSSProperties>;
