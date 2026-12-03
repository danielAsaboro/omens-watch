import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkHonesty, FOOTER } from '../scripts/lib/honesty.mjs';

test('word buy fails', () => {
  assert.ok(checkHonesty('You should buy now').length > 0);
});

test('tell line with number but no n= fails', () => {
  assert.ok(checkHonesty('- tell hit rate 62%').length > 0);
});

test('tell line with n= passes', () => {
  assert.deepEqual(checkHonesty('- tell hit rate 62% n=40'), []);
});

test('footer alone does not trigger word check', () => {
  assert.deepEqual(checkHonesty(FOOTER), []);
});
