# Omens Watch: a Kiro Crew app

## Goal

Build a Kiro Crew app (an `app.json` package, see https://kiro.dev/docs/crew/apps/manifest.md) that watches the Omens project from inside Crew:

1. **Hourly forward-log check.** Omens publishes the head of a hash-chained forward log as a plain Nostr kind-1 note. The note content is a 64-char lowercase hex SHA-256 (the chain head). Author pubkey (hex): `c5487c7002a1f6cd663b7324e1e28b14727ebd2da4db5cf82f0cffcd900b00d2` (npub `npub1c4y8cuqz58mv6e3mwvjwrc5tz3e8a0fd5nd4e7p0pnlumyqtqrfqkgwthu`). Relays: `wss://relay.damus.io`, `wss://nos.lol`, `wss://relay.primal.net`. The check reads the newest head note from all three relays and alerts when no head has appeared for more than 3 hours.
2. **Morning digest.** Every morning it calls the Omens MCP server tool `what_is_lining_up` and writes a short Markdown digest of what is lining up.
3. **Honesty rules** on everything it writes: signals only, never trading advice, and every number carries its n (settled markets scored).

Everything must be small, real and working. No mocks of the relays or the MCP server in the shipped code path (tests may use fixtures).

## Constraints

- Runtime: Node.js 22+ only, **zero npm dependencies**. Use the global `WebSocket` (Node 22+) and `node:crypto`, `node:child_process`, `node:fs`, `node:test`.
- Never read, copy or reference any Nostr secret key. The app is read-only on Nostr: it only sends `REQ` and `CLOSE`.
- Public copy and digests must not use trending news topics as hooks. Describe wallets only by age, size and timing.
- Keep messages short and plain.
- License: MIT (`LICENSE` file, copyright 2026 Daniel Asaboro).

## Layout to create

```
app.json
agents/omens-watch.json
skills/omens-watch/SKILL.md
scripts/check-head.mjs
scripts/digest.mjs
scripts/lib/nostr.mjs
scripts/lib/mcp-stdio.mjs
scripts/lib/honesty.mjs
test/*.test.mjs
test/fixtures/*.json
package.json        (no dependencies; "test": "node --test test/")
LICENSE
README.md
```

## Requirements

### `scripts/lib/nostr.mjs`
- `fetchHeads({ relays, pubkey, limit, timeoutMs })`: open one WebSocket per relay in parallel, send `["REQ", subId, {"authors":[pubkey], "kinds":[1], "limit": limit}]`, collect `EVENT`s until `EOSE` or timeout, send `CLOSE`, close the socket. A relay that errors or times out is reported, never thrown.
- `eventId(event)`: NIP-01 id = sha256 of `JSON.stringify([0, pubkey, created_at, kind, tags, content])`. Keep only events whose recomputed id matches `event.id`, whose `pubkey` matches, and whose `content` is 64 lowercase hex chars (a chain head).
- Deduplicate by id across relays; record which relays returned each event.

### `scripts/check-head.mjs`
- Options: `--max-age-hours` (default 3), `--json`, `--state <file>` (default `$OMENS_WATCH_DATA/state.json`, else `./data/state.json`).
- Output one line per relay (ok / timeout / error, newest head age), then a verdict line:
  - `OK: newest head <hash8> is <X>h <Y>m old, seen on <k>/3 relays.`
  - `ALERT: no head for <X>h <Y>m (limit 3h). Last head <hash8> at <ISO time>, seen on <k>/3 relays.`
  - `ALERT: no relay answered.` if all three fail.
- Append each run as one JSON line to `<data>/checks.jsonl` (time, verdict, age seconds, head id, relays) and keep `state.json` with the last head seen, so a new head since the previous run is reported as `new head since last check`.
- Exit code 0 for OK, 2 for ALERT, 1 for an internal error.

### `scripts/lib/mcp-stdio.mjs`
- A minimal MCP stdio client (JSON-RPC 2.0, newline-delimited): spawn a command, send `initialize` (protocolVersion `2025-06-18`), then `notifications/initialized`, then `tools/call`, return the parsed result, kill the child. Timeout 60 s.

### `scripts/digest.mjs`
- Spawns the Omens MCP server. Default command: `pnpm --silent exec tsx skeleton/mcp/server.ts` with cwd `$OMENS_DIR` (default `~/development/kiroween`). Allow override with `OMENS_MCP_CMD`.
- Calls `what_is_lining_up` with no arguments. Its text content is JSON shaped like:
  `{ asOf: {hour, index} | null, note, questions: [{ id, question, board, status: 'graded'|'ungraded', gap: {points, tells, market, hour} | null, leadSource: {tell, weight} | null, leadSourceNote?, tells: [{ tell, state, verdict, n, rows, lowN, weight }] }] }`
- Writes `<data>/digests/YYYY-MM-DD.md` and prints it. Format: a title with the date, the `asOf` hour, then one short section per question: gap in points (tells vs market, with the n of the lead tell), the lead source, and one line per tell: `verdict · n=<n>` (add `low n` when `lowN`). Ungraded questions say `not graded yet` and list tells with their n. End with the line `Signals only. Not trading advice.`
- Before writing, run the honesty check; if it fails, print the failures and exit 3 without writing.

### `scripts/lib/honesty.mjs`
- `checkHonesty(markdown)` returns a list of failures:
  - any number in a tell or gap line with no `n=` on that line,
  - any of the words buy, sell, bet, trade, long, short, invest, profit (case-insensitive, whole word) outside the fixed footer line.

### Agent and skill
- `agents/omens-watch.json`: name `omens-watch`, model `auto`, a short prompt that says to follow the `omens-watch` skill, tools `["@kirocrew-core"]`.
- `skills/omens-watch/SKILL.md` (frontmatter: name, description, triggers `[omens, forward log, chain head, digest, lining up]`): how to run each script, how to read exit codes, to report the verdict line verbatim, to raise an alert in chat on exit 2, and the honesty rules.

### `app.json`
- `name: omens-watch`, `version: 0.1.0`, `displayName: Omens Watch`, short description, `author: danielAsaboro`, `license: MIT`, tags.
- `agents`, `skills` as above.
- `crons`:
  - `forward-head-check`: `every: 3600`, agent `omens-watch`, message telling it to run `node scripts/check-head.mjs` from the app folder and report the verdict.
  - `morning-digest`: `cron_expr: "0 7 * * *"`, agent `omens-watch`, message telling it to run `node scripts/digest.mjs` and post the digest.
- `contributes.commands`: `check-forward-log` ("Omens: check forward log") and `omens-digest` ("Omens: today's digest"), each seeding the matching prompt.
- `dependencies.commands: ["node"]`, `optionalCommands: ["pnpm"]`.
- `permissions`: `{ "api": ["/api/crons", "/api/status"], "cron": true, "network": true, "storage": true }`.

### Tests (`node --test test/`)
- `eventId` matches a real event (use this one from relay.damus.io):
  `{"kind":1,"id":"13b2cf5d3c0168b1084cc594ed7c5fa37d3b98f38777c71b02393bf5c48d0ee3","pubkey":"c5487c7002a1f6cd663b7324e1e28b14727ebd2da4db5cf82f0cffcd900b00d2","created_at":1796191850,"tags":[],"content":"d0aff8282b0ffba0797cf7185980b62e2e23ce362907342713ae3dfa48b583b9","sig":"58cd23effcdc76b08fda91f00a6292bb07bceacf36bbb9c7154b07bcc7ed609dc912444556641ba11648946b415e96fe4b48e66676fda610bdaf19f30b5a788a"}`
  and a tampered copy is rejected.
- Verdict logic: OK under 3 h, ALERT over 3 h, ALERT when no relay answers.
- Digest rendering from a fixture of the JSON shape above passes the honesty check; a digest with `buy` or a number without `n=` fails it.

### README.md
Sections: what it does (3 bullets), install into Crew (`curl -X POST http://localhost:5476/api/apps/install -d '{"source": "/path/to/omens-watch"}'` then enable, or Apps → Install from local path), run by hand (`node scripts/check-head.mjs`, `node scripts/digest.mjs`), configuration env vars (`OMENS_DIR`, `OMENS_MCP_CMD`, `OMENS_WATCH_DATA`), honesty rules, and "How Kiro Crew built it" (this spec was run with `kirocrew run TASK.md`; leave a placeholder section `## Proof it ran` to be filled after the first real runs). Plain, short sentences.

## Acceptance criteria
- `npm test` passes.
- `node scripts/check-head.mjs` runs against the three live relays and prints a verdict line and exits 0 or 2.
- `OMENS_DIR=~/development/kiroween node scripts/digest.mjs` writes a digest that passes the honesty check.
- `app.json` passes the manifest validation rules (kebab-case name, semver, relative paths inside the app root, each cron has `every` or `cron_expr`).
- No secrets, no npm dependencies.
