import test from 'node:test';
import assert from 'node:assert/strict';
import en from '../src/i18n/translations/en.js';
import hi from '../src/i18n/translations/hi.js';
import kn from '../src/i18n/translations/kn.js';
import ta from '../src/i18n/translations/ta.js';
import ml from '../src/i18n/translations/ml.js';
import te from '../src/i18n/translations/te.js';
import mr from '../src/i18n/translations/mr.js';

function flattenEntries(obj, prefix = '') {
  const entries = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      entries.push(...flattenEntries(v, path));
    } else {
      entries.push([path, String(v)]);
    }
  }
  return entries;
}

const LANGUAGES = { hi, kn, ta, ml, te, mr };
const enEntries = flattenEntries(en);
const enMap = Object.fromEntries(enEntries);
const ALLOW_SAME_AS_EN = new Set(['appName']);

for (const [lang, dict] of Object.entries(LANGUAGES)) {
  const langEntries = flattenEntries(dict);
  const langMap = Object.fromEntries(langEntries);

  test(`${lang} has all translation keys from en`, () => {
    const missing = enEntries.map(([k]) => k).filter((k) => !(k in langMap));
    assert.deepEqual(missing, [], `Missing keys in ${lang}: ${missing.join(', ')}`);
  });

  test(`${lang} has no untranslated English values`, () => {
    const identical = langEntries
      .filter(([k, v]) => !ALLOW_SAME_AS_EN.has(k) && v === enMap[k])
      .map(([k]) => k);
    assert.deepEqual(identical, [], `Identical to English in ${lang}: ${identical.join(', ')}`);
  });
}
