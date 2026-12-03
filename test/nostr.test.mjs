import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventId, isHeadEvent, dedupeEvents } from '../scripts/lib/nostr.mjs';

const real = JSON.parse(readFileSync(new URL('./fixtures/head-event.json', import.meta.url), 'utf8'));
const PUB = real.pubkey;

test('eventId matches the real event id', () => {
  assert.equal(eventId(real), real.id);
});

test('real event is a head event', () => {
  assert.equal(isHeadEvent(real, PUB), true);
});

test('changed content is rejected', () => {
  assert.equal(isHeadEvent({ ...real, content: 'a'.repeat(64) }, PUB), false);
});

test('changed created_at is rejected', () => {
  assert.equal(isHeadEvent({ ...real, created_at: real.created_at + 1 }, PUB), false);
});

test('wrong pubkey is rejected', () => {
  assert.equal(isHeadEvent(real, 'f'.repeat(64)), false);
});

test('non-hex content is rejected', () => {
  assert.equal(isHeadEvent({ ...real, content: 'z'.repeat(64) }, PUB), false);
});

test('uppercase content is rejected', () => {
  assert.equal(isHeadEvent({ ...real, content: real.content.toUpperCase() }, PUB), false);
});

test('dedupe merges relays for the same id', () => {
  const out = dedupeEvents([
    { relay: 'wss://a', events: [real] },
    { relay: 'wss://b', events: [real] },
    { relay: 'wss://a', events: [real] },
  ]);
  assert.equal(out.length, 1);
  assert.deepEqual(out[0].relays, ['wss://a', 'wss://b']);
});
