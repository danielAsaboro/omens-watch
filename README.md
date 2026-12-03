# Omens Watch

A Kiro Crew app that watches the Omens project.

## What it does

- Checks the Omens forward log head on three Nostr relays every hour. It alerts when no new head has appeared for more than 3 hours.
- Writes a short Markdown digest each morning from the Omens MCP tool `what_is_lining_up`.
- Applies honesty rules to everything it writes.

## Install into Crew

```sh
curl -X POST http://localhost:5476/api/apps/install -d '{"source": "/path/to/omens-watch"}'
```

Then enable the app. Or use Apps -> Install from local path in the dashboard.

## Run by hand

Needs Node.js 22+. No npm dependencies.

```sh
node scripts/check-head.mjs            # hourly head check
node scripts/check-head.mjs --json     # same, as JSON
node scripts/digest.mjs                # morning digest
npm test                               # tests
```

## Configuration

| Variable | Meaning |
| --- | --- |
| `OMENS_DIR` | Path to the Omens project. Used to start its MCP server. |
| `OMENS_MCP_CMD` | Command that starts the Omens MCP server. Overrides the default. |
| `OMENS_WATCH_DATA` | Folder for state and check logs. Default `./data`. |

## Honesty rules

- Signals only. Never trading advice.
- Every number carries its n (settled markets scored).
- No trending news as hooks. Wallets are described only by age, size and timing.
- Every digest ends with: "Signals only. Not trading advice."
- The app is read-only on Nostr. It never touches a secret key.

## How Kiro Crew built it

The spec was run in the Kiro Crew Task Runner.

## Proof it ran

