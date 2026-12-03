# Omens Watch

A Kiro Crew app that watches the Omens project.

## What it does

- Checks the Omens forward log head on three Nostr relays every hour. It alerts when no new head has appeared for more than 3 hours.
- Writes a short Markdown digest each morning from the Omens MCP tool `what_is_lining_up`.
- Applies honesty rules to everything it writes.

## Install into Crew

Install the app from a local folder:

```sh
git clone https://github.com/danielAsaboro/omens-watch
kirocrew app install ./omens-watch
kirocrew app enable omens-watch
```

Or in the dashboard: Apps → Discover → Manage app sources → Install from Path, then Library → Enable. Crew asks you to trust the app's code before it enables it.

Crew puts the app in `~/.kiro/crew/apps/omens-watch`.

## How it runs

The two crons are Python scripts. They run with no agent and no approvals. Nobody needs to answer a prompt.

Each script calls `node` in the app folder. Then it sends a notification with the result.

- `crons/forward_head_check.py` runs every hour. It calls `node scripts/check-head.mjs --json`. It notifies on an alert, on a new head, or on a failure. Otherwise it stays quiet.
- `crons/morning_digest.py` runs at 07:00. It calls `node scripts/digest.mjs`. It notifies with the digest, or with the failure.

Fire a cron now instead of waiting:

```sh
kirocrew cron list | grep omens-watch    # find the job ids
kirocrew cron trigger <job id>
kirocrew cron history <job id>
```

After you change a cron in `app.json`, disable and enable the app. Crew only reads a cron's script when it creates the job.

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

Kiro Crew wrote the code. Each spec is in the repo. Each one ran in the Task Runner (dashboard → Task Runner → From Spec, run unattended, workspace set to this repo). Crew planned the steps, ran each in its own session, reviewed the diff and committed it as `step N: …`.

| Spec | What it did | Steps |
| --- | --- | --- |
| [`TASK.md`](TASK.md) | First build: scripts, tests, agent, skill, manifest, README | 21/21 passed |
| [`FIX-1.md`](FIX-1.md) | Render the real `what_is_lining_up` shape (captured in `test/fixtures/lining-up-live.json`) | 8/8 passed |
| [`FIX-2.md`](FIX-2.md) | Move the crons to Python script crons so they run unattended | 9/9 passed |

Each fix came from running the app for real. The first digest printed tell lines with no names. The first agent cron had no shell and no one to answer its prompts, so it did nothing. The fixes went back to Crew as new specs.

![Task Runner: 21/21 steps done](docs/proof/crew-task-runner-21-of-21.jpg)

## Proof it ran

Kiro Crew 0.14.1 on macOS, Dec 3 2026.

`npm test`: 26 node tests and 6 python tests pass.

`kirocrew cron history` after triggering both jobs in the gateway:

```
omens-watch/forward-head-check  2026-12-03 08:50:46  success  4.2s
omens-watch/morning-digest      2026-12-03 08:51:08  success  1.3s
```

The hourly check against the live relays, by hand. The log really had stopped publishing, so it alerts:

```
wss://relay.damus.io: ok, newest head age 25h 11m
wss://nos.lol: ok, newest head age 184h 53m
wss://relay.primal.net: ok, newest head age 147h 10m
ALERT: no head for 25h 11m (limit 3h). Last head d0aff828 at 2026-12-02T06:10:50.000Z, seen on 1/3 relays.
exit=2
```

The same alert, as the Crew notification from the cron run. Damus errored on that run, so the newest head it could see was older:

![Crew notification: Omens Watch ALERT](docs/proof/crew-alert-notification.jpg)

The digest's tell lines, from the live MCP server:

```
- fresh-wallets: killed · n=96
- tankers: killed · n=96
- pizza: ungraded · n=0 · low n · Collecting
Signals only. Not trading advice.
```


## It caught a real outage

On its first runs, the check found that the forward log had gone quiet. Before the fix:

```
ALERT: no head for 25h 11m (limit 3h). Last head d0aff828 at 2026-12-02T06:10:50.000Z, seen on 1/3 relays.
```

Cause: the publisher's launchd PATH had no `/opt/homebrew/bin`, so `nak` was not found and no head was posted from 2026-12-02 06:10 UTC. The logger kept writing readings the whole time.

After the PATH was fixed, head 7cda66b4 (seq 1888, covering 1452–1888) was posted at 2026-12-03 13:20 UTC. The next check:

```
wss://relay.primal.net: ok, newest head age 0h 0m
OK: newest head 7cda66b4 is 0h 0m old, seen on 1/3 relays.
new head since last check
```
