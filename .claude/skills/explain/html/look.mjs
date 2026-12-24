#!/usr/bin/env node
// Opens an explainer page in a real browser at desktop and phone width, clicks every diagram step,
// opens every fold, reports what is broken and saves two full-page screenshots to look at.
// Run from the repo: node .claude/skills/explain/html/look.mjs <page.html> <screenshot folder>
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = join(import.meta.dirname, '../../../..');
const { chromium } = createRequire(join(ROOT, 'apps/web/package.json'))('@playwright/test');

const VIEWPORTS = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } };

/** Runs inside the page: uses every control, then returns the problems it can see. */
function inspect() {
  const problems = [];
  const all = (selector) => [...document.querySelectorAll(selector)];

  for (const trace of all('.trace')) {
    const count = (selector) => trace.querySelectorAll(selector).length;

    for (let tab = 0; tab < count('.tabs button'); tab += 1) {
      trace.querySelectorAll('.tabs button')[tab].click();

      for (let step = 0; step < count('ol button'); step += 1) {
        trace.querySelectorAll('ol button')[step].click();
        if (trace.querySelectorAll('[aria-current=step]').length !== 1)
          problems.push(`scenario ${tab + 1}, step ${step + 1} doesn't light up`);
      }
    }

    for (const box of trace.querySelectorAll('svg g:has(> rect)')) {
      const room = box.querySelector('rect')?.getBBox().width - 8;
      for (const text of box.querySelectorAll(':scope > text'))
        if (text.getBBox().width > room && trace.querySelector('ol'))
          problems.push(`"${text.textContent}" is too wide for its box`);
    }

    trace.querySelector('.tabs button')?.click();
  }

  all('details').forEach((fold) => (fold.open = true));

  const extra = document.documentElement.scrollWidth - innerWidth;
  if (extra > 0) problems.push(`the page scrolls sideways by ${extra} px`);

  for (const link of all('a[href^="#"]'))
    if (!document.getElementById(link.hash.slice(1))) problems.push(`dead link: ${link.hash}`);

  return problems;
}

const [page, folder] = process.argv.slice(2);
if (!page || !folder) {
  console.error('usage: look.mjs <page.html> <screenshot folder>');
  process.exit(1);
}

mkdirSync(folder, { recursive: true });
const browser = await chromium.launch();

for (const [name, viewport] of Object.entries(VIEWPORTS)) {
  const tab = await browser.newPage({ viewport });
  const errors = [];
  tab.on('pageerror', (error) => errors.push(String(error)));
  tab.on('console', (message) => message.type() === 'error' && errors.push(message.text()));

  await tab.goto(pathToFileURL(resolve(page)).href);
  await tab.evaluate(() => document.fonts.ready);

  const problems = [...errors, ...(await tab.evaluate(inspect))];
  const screenshot = join(folder, `${name}.png`);
  await tab.screenshot({ path: screenshot, fullPage: true });

  console.info(`${problems.length ? '✗' : '✓'} ${name}: ${screenshot}`);
  for (const problem of problems) console.error(`  ${problem}`);
  if (problems.length) process.exitCode = 1;
}

await browser.close();
