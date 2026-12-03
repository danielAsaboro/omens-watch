import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderDigest } from '../scripts/lib/render-digest.mjs';
import { checkHonesty } from '../scripts/lib/honesty.mjs';

const load = (f) => JSON.parse(readFileSync(new URL(`./fixtures/${f}`, import.meta.url), 'utf8'));

test('lining-up fixture renders and passes honesty', () => {
  const md = renderDigest(load('lining-up.json'), '2026-12-03');
  assert.match(md, /^# Omens digest 2026-12-03/);
  assert.match(md, /Gap: 12 points \(tells 62% vs market 50%\) · n=48/);
  assert.match(md, /Lead source: new-wallet-timing \(weight 0\.6\) · n=48/);
  assert.match(md, /- new-wallet-timing: survives · n=48\n/);
  assert.match(md, /- size-cluster: survives · n=7 · low n/);
  assert.match(md, /- pizza: ungraded · n=0 · low n · Collecting/);
  assert.match(md, /not graded yet/);
  assert.deepEqual(checkHonesty(md), []);
});

test('null fixture renders and passes honesty', () => {
  const md = renderDigest(load('lining-up-null.json'), '2026-12-03');
  assert.deepEqual(checkHonesty(md), []);
});

test('live fixture renders real shape and passes honesty', () => {
  const md = renderDigest(load('lining-up-live.json'), '2026-12-03');
  assert.ok(md.includes('fresh-wallets: killed · n=96'), md);
  assert.ok(md.includes('Gap: -1.8 points'), md);
  assert.deepEqual(checkHonesty(md), []);
});
