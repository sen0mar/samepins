const MOST_CHARACTERS = 1_000;

// Longer texts are cut before they are searched, which keeps the search quick.
const MOST_SEARCHED = 2 * MOST_CHARACTERS;

// Most specific first. What an error's message may hold besides our own words
// (docs/backend/cross-cutting.md "Sentry").
const PRIVATE: [found: RegExp, instead: string][] = [
  // JavaScript quotes the start of a text that isn't JSON.
  [/(?:\.\.\.)?"[^]*"(?:\.\.\.)? is not valid JSON/g, '"<value>" is not valid JSON'],
  // After ? or # in an address: search words, reset tokens.
  [/(\/[^\s?#"'<>]*)[?#][^\s"'<>]*/g, '$1'],
  [/([?&#][\w-]+)=[^\s&"'<>]*/g, '$1=<value>'],
  [/[\w.!$%&'*+=^`{|}~-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g, '<email>'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b(?::\d+)?/g, '<ip>'],
  [/(?<![\w:])(?:[\da-f]{0,4}:){2,7}[\da-f]{0,4}(?![\w:])/gi, '<ip>'],
  // A position on the map has at least three decimals.
  [/-?\b\d{1,3}\.\d{3,}\b/g, '<number>'],
  // Keys, tokens and ids: long, with a digit in them.
  [/\b(?=[\w-]*\d)[\w-]{24,}\b/g, '<id>'],
];

/** A text without what may be about a person. Our own words and code stay readable. */
export function withoutPrivateData(text: string): string {
  const cleaned = PRIVATE.reduce(
    (rest, [found, instead]) => rest.replace(found, instead),
    withoutEnd(text),
  );

  return cleaned.slice(0, MOST_CHARACTERS);
}

/** Cut between two words: half an email address wouldn't be recognised. */
function withoutEnd(text: string): string {
  return text.length <= MOST_SEARCHED ? text : text.slice(0, MOST_SEARCHED).replace(/\S*$/, '');
}
