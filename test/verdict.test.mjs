import test from 'node:test';
import assert from 'node:assert/strict';
import { computeVerdict, formatAge } from '../scripts/lib/verdict.mjs';

const NOW = 1_800_000_000;
const HEAD = 'a'.repeat(64);
const ev = (ageH) => ({ content: HEAD, created_at: NOW - ageH * 3600 });
const ok = (relay, events) => ({ relay, status: 'ok', events });

test('formatAge', () => {
  assert.equal(formatAge(3600 + 120), '1h 2m');
  assert.equal(formatAge(0), '0h 0m');
});

test('head 1h old gives OK', () => {
  const r = computeVerdict({
    results: [ok('a', [ev(1)]), ok('b', [ev(1)]), ok('c', [])],
    now: NOW,
  });
  assert.equal(r.verdict, 'OK');
  assert.equal(r.ageSeconds, 3600);
  assert.equal(r.seenOn, 2);
  assert.match(r.line, /^OK: newest head aaaaaaaa is 1h 0m old, seen on 2\/3 relays\.$/);
});

test('head 4h old gives ALERT with text', () => {
  const r = computeVerdict({ results: [ok('a', [ev(4)]), ok('b', [ev(4)]), ok('c', [ev(4)])], now: NOW });
  assert.equal(r.verdict, 'ALERT');
  assert.match(r.line, /^ALERT: no head for 4h 0m \(limit 3h\)\. Last head aaaaaaaa at .+, seen on 3\/3 relays\.$/);
});

test('all relays error or time out', () => {
  const r = computeVerdict({
    results: [
      { relay: 'a', status: 'error', events: [] },
      { relay: 'b', status: 'timeout', events: [] },
      { relay: 'c', status: 'error', events: [ev(1)] },
    ],
    now: NOW,
  });
  assert.equal(r.verdict, 'ALERT');
  assert.equal(r.line, 'ALERT: no relay answered.');
});

test('relays answer with no heads', () => {
  const r = computeVerdict({ results: [ok('a', []), ok('b', []), ok('c', [])], now: NOW });
  assert.equal(r.verdict, 'ALERT');
  assert.equal(r.head, null);
});
