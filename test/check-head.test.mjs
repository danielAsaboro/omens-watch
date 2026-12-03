import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPrevHead, isNewHead, writeState, appendCheck } from '../scripts/lib/state.mjs';

const H1 = 'a'.repeat(64);
const H2 = 'b'.repeat(64);

function tmp() {
  const dir = mkdtempSync(join(tmpdir(), 'omens-watch-'));
  return { dir, state: join(dir, 'sub', 'state.json') };
}

test('first run: no state, head is new, state gets written', () => {
  const { dir, state } = tmp();
  try {
    assert.equal(readPrevHead(state), null);
    assert.equal(isNewHead(H1, null), true);
    writeState(state, H1, '2026-01-01T00:00:00.000Z');
    assert.ok(existsSync(state));
    assert.equal(readPrevHead(state), H1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('same head is not new; changed head is new', () => {
  const { dir, state } = tmp();
  try {
    writeState(state, H1, 't1');
    assert.equal(isNewHead(H1, readPrevHead(state)), false);
    assert.equal(isNewHead(H2, readPrevHead(state)), true);
    assert.equal(isNewHead(null, readPrevHead(state)), false);
    writeState(state, H2, 't2');
    assert.equal(readPrevHead(state), H2);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('corrupt state file reads as no previous head', () => {
  const { dir, state } = tmp();
  try {
    writeState(state, H1, 't1');
    appendCheck(state, { x: 1 });
    assert.equal(readPrevHead(join(dir, 'sub', 'checks.jsonl')), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('checks.jsonl gets one valid JSON line per run', () => {
  const { dir, state } = tmp();
  try {
    appendCheck(state, { time: 't1', verdict: 'OK', head: H1 });
    appendCheck(state, { time: 't2', verdict: 'ALERT', head: null });
    const lines = readFileSync(join(dir, 'sub', 'checks.jsonl'), 'utf8').split('\n').filter(Boolean);
    assert.equal(lines.length, 2);
    assert.deepEqual(lines.map((l) => JSON.parse(l).time), ['t1', 't2']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
