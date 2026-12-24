#!/usr/bin/env node
// Turns the body of an explainer page into one self-contained HTML file (skill `explain`, HTML option).
// It adds the styles, script, font and brand colours, and fills the shortcuts listed in guide.md.
// It stops when the body names a file, a line or a diagram box that doesn't exist.
// Run from the repo: node .claude/skills/explain/html/build.mjs <body.html> <output.html>
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';

const KIT = import.meta.dirname;
const ROOT = git('rev-parse', '--show-toplevel');
const REPO_URL = git('remote', 'get-url', 'origin')
  .replace(/^git@([^:]+):/, 'https://$1/')
  .replace(/\.git$/, '');

const FONT =
  'apps/web/node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-standard-normal.woff2';

/** Longest page that still reads in one sitting; the first version of this format had 5,000 words. */
const MAX_WORDS = 1800;

/** What fits in the interactive diagram without overlapping. */
const TRACE_LIMITS = { boxes: 4, name: 12, sub: 15, says: 16 };

// Page colour → token in design/tokens.css.
const COLOURS = {
  bg: 'background',
  ink: 'foreground',
  card: 'card',
  soft: 'muted',
  dim: 'muted-foreground',
  line: 'border',
  pri: 'primary',
  tint: 'accent',
  ok: 'trusted',
  bad: 'destructive',
};

const SLASH = String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/`;
const HASH = String.raw`(?<!\S)#[^\n]*`;
const TS_WORDS =
  'import|export|from|const|let|return|async|await|function|if|else|throw|new|try|catch|finally|for|of|type|interface|class|extends|default|as|satisfies';

// Comments and keywords to colour, per language. Any other file is shown without colours.
const LANGUAGES = {
  ts: [SLASH, TS_WORDS],
  yaml: [HASH, 'true|false'],
  sql: ['--[^\\n]*', 'CREATE|ALTER|TABLE|INDEX|EXTENSION|SELECT|INSERT|UPDATE|FROM|WHERE|IF|NOT|NULL|EXISTS'],
  docker: [HASH, 'FROM|RUN|COPY|USER|CMD|WORKDIR|ENV|EXPOSE|AS|ARG|ENTRYPOINT'],
  sh: [HASH, 'if|then|else|fi|for|do|done|set'],
  json: ['(?!)', 'true|false|null'],
  css: [String.raw`\/\*[\s\S]*?\*\/`, 'var|calc|clamp'],
  tf: [HASH, 'resource|data|variable|output|module|provider|locals'],
};

const LANGUAGE_OF = {
  '.ts': 'ts',
  '.tsx': 'ts',
  '.js': 'ts',
  '.mjs': 'ts',
  '.yaml': 'yaml',
  '.yml': 'yaml',
  '.sql': 'sql',
  '.sh': 'sh',
  '.json': 'json',
  '.css': 'css',
  '.tf': 'tf',
};

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).trim();
}

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const lines = (text) => new Set(text.split('\n'));
const tracked = lines(git('ls-files', '--full-name', ROOT));
const onGitHub = lines(git('ls-tree', '-r', '--name-only', '--full-tree', 'origin/main'));
const changed = lines(git('diff', '--name-only', 'origin/main'));

const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** 'blob' for a file, 'tree' for a folder: also the word GitHub uses in its links. */
function kindIn(files, path) {
  if (files.has(path)) return 'blob';

  return [...files].some((file) => file.startsWith(`${path}/`)) ? 'tree' : null;
}

// ---------- Shortcuts ----------

function fileLink(target) {
  const [path, label = path] = target.split('|');
  const clean = path.replace(/\/$/, '');

  if (!kindIn(tracked, clean)) fail(`[[${path}]]: not a file or folder of the repo`);

  const kind = kindIn(onGitHub, clean);
  if (!kind) return `<code>${escape(label)}</code>`; // not pushed yet: a link would be dead

  return `<a class="f" href="${REPO_URL}/${kind}/main/${clean}">${escape(label)}</a>`;
}

function highlight(code, path) {
  const name = path.split('/').at(-1);
  const language = name.startsWith('Dockerfile') ? 'docker' : LANGUAGE_OF[extname(name)];
  if (!language) return escape(code);

  const [comment, words] = LANGUAGES[language];
  const parts = new RegExp(
    String.raw`(?<c>${comment})|(?<s>'[^'\n]*'|"[^"\n]*"|\`[^\`]*\`)|(?<k>\b(?:${words})\b)`,
    'g',
  );

  let html = '';
  let end = 0;

  for (const match of code.matchAll(parts)) {
    const kind = Object.keys(match.groups).find((key) => match.groups[key] !== undefined);
    html += `${escape(code.slice(end, match.index))}<i class="${kind}">${escape(match[0])}</i>`;
    end = match.index + match[0].length;
  }

  return html + escape(code.slice(end));
}

function excerpt(path, from, to) {
  if (!tracked.has(path)) fail(`{{code ${path}}}: not a file of the repo`);

  const all = readFileSync(join(ROOT, path), 'utf8').trimEnd().split('\n');
  if (from < 1 || from > to || to > all.length)
    fail(`{{code ${path} ${from}-${to}}}: the file has ${all.length} lines`);

  const part = all.slice(from - 1, to);
  const indent = Math.min(...part.filter((l) => l.trim()).map((l) => l.search(/\S/)));
  const code = part.map((l) => l.slice(indent)).join('\n');
  console.info(`  ${path}:${from}  ${part[0].trim()}\n  ${' '.repeat(path.length)}:${to}  ${part.at(-1).trim()}`);

  // Line numbers only match GitHub while the file is the same there.
  const anchor = changed.has(path) ? '' : `#L${from}-L${to}`;
  const name = onGitHub.has(path)
    ? `<a href="${REPO_URL}/blob/main/${path}${anchor}">${path}</a>`
    : `<code>${path}</code>`;

  return `<div class="code"><p class="cap">${name}<span>lines ${from}–${to}</span></p><pre tabindex="0"><code>${highlight(code, path)}</code></pre></div>`;
}

const command = (text) =>
  `<div class="cmd"><pre tabindex="0"><code>${escape(text.trim())}</code></pre><button type="button">Copy</button></div>`;

const pin = (n) => `<span class="pin s" style="--c:var(--d${n})"><span>${n}</span></span>`;

/** The section menu, from every `<section id="…" data-nav="…">`. */
function menu(body) {
  const links = [...body.matchAll(/<section\b[^>]*>/g)].map(([tag]) => {
    const id = /\bid="([^"]+)"/.exec(tag)?.[1];
    const label = /\bdata-nav="([^"]+)"/.exec(tag)?.[1];
    if (!id || !label) fail(`${tag}: every section needs an id and a data-nav`);

    return `<a href="#${id}">${label}</a>`;
  });

  return `<nav aria-label="Sections"><div>${links.join('')}</div></nav>`;
}

// ---------- Interactive diagram ----------

function checkText(label, text, max) {
  if (text && text.length > max) fail(`diagram: ${label} "${text}" is over ${max} characters`);
}

function checkStep({ go = '', says, title, text, file }, boxes) {
  const ends = go.split('>');

  if (ends.length > 2 || ends.some((id) => !Object.hasOwn(boxes, id)) || ends[0] === ends[1])
    fail(`diagram: "go": "${go}" must be "box" or "box>otherBox", from ${Object.keys(boxes)}`);
  if (says && ends.length === 1) fail(`diagram: "${go}" has no arrow, so "says" would not show`);
  if (!title || !text) fail(`diagram: step "${go}" needs a title and a text`);
  if (file && !kindIn(tracked, file)) fail(`diagram: ${file} is not in the repo`);

  checkText('says', says, TRACE_LIMITS.says);
}

function checkTraces(body) {
  for (const [, json] of body.matchAll(/<script type="application\/json">([\s\S]*?)<\/script>/g)) {
    let trace;
    try {
      trace = JSON.parse(json);
    } catch (error) {
      fail(`diagram: ${error.message}`);
    }

    const { label, boxes = {}, scenarios = [] } = trace;
    const count = Object.keys(boxes).length;
    if (!label) fail('diagram: "label" is missing (the description for screen readers)');
    if (count < 2 || count > TRACE_LIMITS.boxes) fail(`diagram: ${count} boxes; use 2 to 4`);
    if (scenarios.length === 0) fail('diagram: no scenarios');

    for (const [name, sub] of Object.values(boxes)) {
      checkText('box name', name, TRACE_LIMITS.name);
      checkText('box detail', sub, TRACE_LIMITS.sub);
    }

    for (const { name, off, steps = [] } of scenarios) {
      if (!name || steps.length === 0) fail('diagram: every scenario needs a name and steps');
      if (off && !Object.hasOwn(boxes, off)) fail(`diagram: "off": "${off}" is not a box`);
      for (const step of steps) checkStep(step, boxes);
    }
  }
}

// ---------- Page ----------

/** The brand colours, light and dark, read from the design tokens. */
function colours() {
  const css = readFileSync(join(ROOT, 'design/tokens.css'), 'utf8');
  const light = /^:root \{([\s\S]*?)^\}/m.exec(css)?.[1] ?? '';
  const dark = /^\.dark \{([\s\S]*?)^\}/m.exec(css)?.[1] ?? '';

  const value = (block, token) =>
    new RegExp(`--${token}:\\s*([^;]+);`).exec(block)?.[1] ?? fail(`no --${token} in design/tokens.css`);

  const themed = Object.entries(COLOURS).map(
    ([name, token]) => `--${name}:light-dark(${value(light, token)},${value(dark, token)})`,
  );
  const pins = [1, 2, 3, 4, 5, 6].map((n) => `--d${n}:${value(css, `color-day-${n}`)}`);

  return `:root{--brand:${value(light, 'primary')};${[...themed, ...pins].join(';')}}`;
}

function fontFace() {
  const file = join(ROOT, FONT);

  if (!existsSync(file)) {
    console.warn('! brand font not found (run pnpm install): the page will use a system font');
    return '';
  }

  const data = readFileSync(file).toString('base64');
  return `@font-face{font-family:Bricolage;src:url(data:font/woff2;base64,${data}) format("woff2");font-weight:200 800;font-stretch:75% 100%}`;
}

function fill(body) {
  const filled = body
    .replace(/<!--[\s\S]*?-->\n?/g, '')
    .replace('{{menu}}', () => menu(body))
    .replace(/\{\{code (\S+) (\d+)-(\d+)\}\}/g, (_, path, from, to) => excerpt(path, +from, +to))
    .replace(/\{\{cmd ([\s\S]+?)\}\}(?!\})/g, (_, text) => command(text))
    .replace(/\{\{pin ([1-6])\}\}/g, (_, n) => pin(n))
    .replace(/\{\{pr (\d+)\}\}/g, (_, n) => `<a href="${REPO_URL}/pull/${n}">#${n}</a>`)
    .replace(/\[\[([^\]\n]+)\]\]/g, (_, target) => fileLink(target));

  const unknown = /\{\{(menu|code|cmd|pin|pr)\b[^\n]*/.exec(filled);
  if (unknown) fail(`shortcut not understood: ${unknown[0]}`);

  return filled;
}

function countWords(html) {
  const visible = html.replace(/<(script|pre)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

  return visible.split(/\s+/).filter(Boolean).length;
}

const [input, output] = process.argv.slice(2);
if (!input || !output) fail('usage: build.mjs <body.html> <output.html>');

const source = readFileSync(input, 'utf8');
const title = /<h1>([^<]+)<\/h1>/.exec(source)?.[1] ?? fail('the body has no <h1>');
checkTraces(source);

const body = fill(source);
const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
${fontFace()}
${colours()}
${readFileSync(join(KIT, 'page.css'), 'utf8')}</style>
</head>
<body>
${body.trim()}
<script>
${readFileSync(join(KIT, 'page.js'), 'utf8')}</script>
</body>
</html>
`;

mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, page);

const words = countWords(body);
console.info(`✓ ${output}: ${words} words, ${Math.round(page.length / 1024)} KB`);
if (words > MAX_WORDS) console.warn(`! over ${MAX_WORDS} words: cut or fold something away`);
