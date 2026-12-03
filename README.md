# Omens Watch

A Kiro Crew app that watches the Omens project.

## What it does

- Checks the Omens forward log head on three Nostr relays every hour. It alerts when no new head has appeared for more than 3 hours.
- Writes a short Markdown digest each morning from the Omens MCP tool `what_is_lining_up`.
- Applies honesty rules to everything it writes.

## Install into Crew

Install the app from a local folder:

```sh
curl -X POST http://localhost:5476/api/apps/install -d '{"source": "/path/to/omens-watch"}'
```

You can also use Apps -> Install from local path in the dashboard. Then enable the app.

Crew puts the app in `~/.kiro/crew/apps/omens-watch`.

## How it runs

The two crons are Python scripts. They run with no agent and no approvals. Nobody needs to answer a prompt.

Each script calls `node` in the app folder. Then it sends a notification with the result.

- `crons/forward_head_check.py` runs every hour. It calls `node scripts/check-head.mjs --json`. It notifies on an alert, on a new head, or on a failure. Otherwise it stays quiet.
- `crons/morning_digest.py` runs at 07:00. It calls `node scripts/digest.mjs`. It notifies with the digest, or with the failure.

Test a cron without waiting for the schedule:

```sh
cd ~/.kiro/crew/apps/omens-watch
kirocrew cron preview crons/forward_head_check.py:run
kirocrew cron preview crons/morning_digest.py:run
```

## Run by hand

Needs Node.js 22+. No npm dependencies.

```sh
node scripts/check-head.mjs            # hourly head check
node scripts/check-head.mjs --json     # same, as JSON
node scripts/digest.mjs                # morning digest
npm test                               # node and python tests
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

