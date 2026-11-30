#!/usr/bin/env node
// Spacing check on the built site: fails when a word runs straight into a
// link or another inline element, as in "stopped at 239.Again" or
// "all 4Mru". In .astro templates, a line break between text and an element
// on the next line can vanish in the build; end the line with {' '} instead.
//
//   node scripts/check-spacing.mjs [dist]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2] ?? 'dist';
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.html')) files.push(p);
  }
};
walk(root);

const INLINE = 'a|code|strong|em|b|i|abbr|kbd'; // not span: the site styles its spans as labels
// a letter, digit or sentence mark, then an inline element whose text starts
// with a letter or digit: nothing separates the two words on the page
const GLUED = new RegExp(`([A-Za-z0-9.,;:!?])<(${INLINE})\\b[^>]*>(?=[A-Za-z0-9])`, 'g');
// the same the other way round: an inline element that ends in a letter or
// sentence mark, then a word with no space
const GLUED_AFTER = new RegExp(`([A-Za-z0-9.,;:!?])</(${INLINE})>(?=[A-Za-z])`, 'g');
// a number from a claim running into the next word, inside one text run
const NUMBER_WORD = /(?<=[\s(>])\d[\d,.]*(?=[A-Z][a-z]{2,})/g;

const found = [];
for (const file of files) {
  const html = readFileSync(file, 'utf8')
    .replace(/<(script|style|pre|svg|textarea)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const show = (i) => html.slice(Math.max(0, i - 40), i + 50).replace(/\s+/g, ' ');
  for (const re of [GLUED, GLUED_AFTER, NUMBER_WORD])
    for (const m of html.matchAll(re)) {
      // inside a tag (an attribute value), not text
      const before = html.slice(Math.max(0, m.index - 200), m.index + 1);
      if (before.lastIndexOf('<') > before.lastIndexOf('>')) continue;
      found.push(`${relative(root, file)}: ${show(m.index)}`);
    }
}

if (found.length) {
  console.error(`check:spacing: ${found.length} place(s) where a word runs into the next one:`);
  for (const f of found) console.error('  ' + f);
  process.exit(1);
}
console.log(`check:spacing: ${files.length} pages, no glued words`);
