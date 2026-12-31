/** @jsxRuntime automatic */
import type { Resources } from '@samepins/i18n';
import { OPERATOR, type Language } from '@samepins/shared';
import { Button, Section, Text } from 'react-email';
import { fill } from './fill';
import { Layout } from './layout';
import { styles } from './styles';

/** What a receipt must say (docs/payments-legal/money.md "Receipt content"). */
export interface Receipt {
  number: string;
  guideTitle: string;
  guideLink: string;
  sellerName: string;
  priceCents: number;
  vatCents: number;
  vatRateBp: number;
  isVatExempt: boolean;
  /** Moments as ISO text: a job's data is JSON. */
  paidAt: string;
  consentAt: string;
  /** The exact words the buyer agreed to, in the language they read. */
  waiver: { text: string; language: Language };
  isTest: boolean;
}

interface PurchaseReceiptProps {
  receipt: Receipt;
  language: Language;
  texts: Resources['emails'];
}

export function PurchaseReceipt({ receipt, language, texts }: PurchaseReceiptProps) {
  const words = texts.purchaseReceipt;
  const { sellerName, guideLink, isTest, isVatExempt, waiver } = receipt;

  return (
    <Layout language={language} heading={words.heading} footer={words.footer}>
      {isTest && <Text style={styles.paragraph}>{words.test}</Text>}

      <Section>
        <table width="100%" cellPadding={0} cellSpacing={0}>
          <tbody>
            {linesOf(receipt, language, words).map(([label, value]) => (
              <tr key={label}>
                <td style={styles.label}>{label}</td>
                <td style={label === words.price ? styles.total : styles.value}>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      {isVatExempt && <Text style={styles.note}>{words.vatExempt}</Text>}

      <Button href={guideLink} style={styles.button}>
        {words.button}
      </Button>

      <Text style={styles.paragraph}>
        {fill(words.waiver, { date: dateIn(language, receipt.consentAt) })}
      </Text>
      <Text lang={waiver.language} style={styles.paragraph}>
        {waiver.text}
      </Text>
      <Text style={styles.paragraph}>{words.rights}</Text>
      <Text style={styles.note}>
        {fill(words.onBehalf, {
          seller: sellerName,
          operator: OPERATOR.name,
          email: OPERATOR.email,
        })}
      </Text>
    </Layout>
  );
}

function linesOf(
  receipt: Receipt,
  language: Language,
  words: Resources['emails']['purchaseReceipt'],
): [label: string, value: string][] {
  const { guideTitle, sellerName, number, paidAt, priceCents, vatCents, vatRateBp } = receipt;
  const rate = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 });
  const vat = `${eurosIn(language, vatCents)} (${rate.format(vatRateBp / 10_000)})`;

  return [
    [words.guide, guideTitle],
    [words.seller, sellerName],
    [words.date, dateIn(language, paidAt)],
    [words.number, number],
    [words.price, eurosIn(language, priceCents)],
    ...(receipt.isVatExempt ? [] : [[words.vat, vat] satisfies [string, string]]),
  ];
}

const eurosIn = (language: Language, cents: number) =>
  new Intl.NumberFormat(language, { style: 'currency', currency: 'EUR' }).format(cents / 100);

/** The day in Paris, where Samepins is. */
const dateIn = (language: Language, moment: string) =>
  new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(
    new Date(moment),
  );
