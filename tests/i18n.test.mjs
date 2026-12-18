// Every language has every text, with the same {placeholders}.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

const load = (l) =>
  Object.fromEntries(
    [...fs.readFileSync(new URL(`../src/i18n/locales/${l}.ts`, import.meta.url), 'utf8').matchAll(/^\s*["']([\w.]+)["']\s*:\s*(["'])(.*)\2,?\s*$/gm)].map((m) => [m[1], m[3]]),
  );
const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const en = load('en');

for (const language of ['tr', 'de', 'fr', 'es', 'it', 'ru', 'ar']) {
  test(`language ${language} is complete`, () => {
    const dictionary = load(language);
    assert.deepEqual(Object.keys(en).filter((key) => !(key in dictionary)), []);
    assert.deepEqual(Object.keys(en).filter((key) => holes(en[key]) !== holes(dictionary[key] ?? '')), []);
  });
}
