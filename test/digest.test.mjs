import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderDigest } from '../scripts/lib/render-digest.mjs';
import { checkHonesty } from '../scripts/lib/honesty.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));

test('lining-up fixture renders and passes honesty', () => {
  const md = renderDigest(load('lining-up.json'), '2026-12-03');
  assert.match(md, /^# Omens digest 2026-12-03/);
  assert.deepEqual(checkHonesty(md), []);
});

test('null fixture renders and passes honesty', () => {
  const md = renderDigest(load('lining-up-null.json'), '2026-12-03');
  assert.deepEqual(checkHonesty(md), []);
});
