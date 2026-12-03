#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fetchHeads, isHeadEvent } from './lib/nostr.mjs';
import { computeVerdict, relayLine } from './lib/verdict.mjs';

const PUBKEY = 'c5487c7002a1f6cd663b7324e1e28b14727ebd2da4db5cf82f0cffcd900b00d2';
const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net'];

function parseArgs(argv) {
  const opts = { maxAgeHours: 3, json: false, state: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--max-age-hours') opts.maxAgeHours = Number(argv[++i]);
    else if (a.startsWith('--max-age-hours=')) opts.maxAgeHours = Number(a.split('=')[1]);
    else if (a === '--state') opts.state = argv[++i];
    else if (a.startsWith('--state=')) opts.state = a.slice(8);
    else throw new Error(`unknown argument: ${a}`);
  }
  if (!Number.isFinite(opts.maxAgeHours) || opts.maxAgeHours <= 0) {
    throw new Error('--max-age-hours must be a positive number');
  }
  if (!opts.state) {
    opts.state = process.env.OMENS_WATCH_DATA
      ? join(process.env.OMENS_WATCH_DATA, 'state.json')
      : resolve('data', 'state.json');
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const dataDir = dirname(resolve(opts.state));
  mkdirSync(dataDir, { recursive: true });

  const fetched = await fetchHeads({ relays: RELAYS, pubkey: PUBKEY });
  const results = fetched.relays.map((r) => ({
    ...r,
    events: (r.events || []).filter((e) => isHeadEvent(e, PUBKEY)),
  }));
  const now = Math.floor(Date.now() / 1000);
  const v = computeVerdict({ results, now, maxAgeHours: opts.maxAgeHours });

  let prev = null;
  try {
    prev = JSON.parse(readFileSync(opts.state, 'utf8')).head ?? null;
  } catch {}
  const isNew = v.head !== null && v.head !== prev;

  const lines = results.map((r) => relayLine(r, now));
  const time = new Date(now * 1000).toISOString();
  const out = {
    time,
    verdict: v.verdict,
    line: v.line,
    ageSeconds: v.ageSeconds,
    head: v.head,
    newHead: isNew,
    relays: results.map((r) => ({ relay: r.relay, status: r.status, error: r.error, line: relayLine(r, now) })),
  };

  appendFileSync(
    join(dataDir, 'checks.jsonl'),
    JSON.stringify({ time, verdict: v.verdict, ageSeconds: v.ageSeconds, head: v.head, relays: out.relays }) + '\n',
  );
  if (v.head) {
    writeFileSync(opts.state, JSON.stringify({ head: v.head, checkedAt: time }, null, 2) + '\n');
  }

  if (opts.json) {
    console.log(JSON.stringify(out, null, 2));
  } else {
    for (const l of lines) console.log(l);
    console.log(v.line);
    if (isNew) console.log('new head since last check');
  }
  return v.verdict === 'OK' ? 0 : 2;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`error: ${err?.message || err}`);
    process.exit(1);
  },
);
