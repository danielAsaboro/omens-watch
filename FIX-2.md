# Omens Watch fix 2: make the crons run unattended inside Crew

## Problem
Installed in Kiro Crew 0.14.1, the hourly cron fired but did nothing. Its agent answered: "I did not run `node scripts/check-head.mjs`". Two causes:
1. `agents/omens-watch.json` only has `["@kirocrew-core"]`, so the agent has no shell.
2. Agent crons use hook-based approval. A cron has nobody to answer prompts, and the manifest cannot set `approval_mode`.

Crew manifest crons also accept a `script` field: deterministic Python, `"script": "<path relative to app root>.py:run"`. Crew calls `run(ctx)` with no agent and no approvals. `ctx.notify(text)` delivers a notification. `from kiro_crew.cron_script import Skip, Done` ends a tick quietly. Test one locally with `kirocrew cron preview <file.py>:run`.

## Requirements
- Add `crons/forward_head_check.py` with `run(ctx)`:
  - Resolve the app root as the parent of the `crons/` folder (`Path(__file__).resolve().parent.parent`).
  - Run `node scripts/check-head.mjs --json` there with `subprocess.run` (timeout 90 s). Set `OMENS_WATCH_DATA` to `<app root>/data` unless it is already set.
  - Exit 2 (ALERT): `ctx.notify("Omens Watch: " + verdict line)`.
  - Exit 0 (OK): notify only when the state says there is a new head since the last check; otherwise `raise Skip()`.
  - Exit 1 or a crash: `ctx.notify("Omens Watch: check failed: " + first stderr line)`.
  - Read the verdict line from the `--json` output if it carries one, or else from the last non-empty stdout line. Check what `check-head.mjs --json` prints first.
- Add `crons/morning_digest.py` with `run(ctx)`: run `node scripts/digest.mjs` the same way (timeout 120 s, also pass through `OMENS_DIR` and `OMENS_MCP_CMD` when set). On exit 0, `ctx.notify(digest markdown)`. Otherwise notify `Omens Watch: digest failed: <first stderr line>`.
- Both scripts use only the Python standard library plus `kiro_crew.cron_script`. Guard that import so the module still imports outside Crew. Fall back to local `Skip` and `Done` exception classes.
- `app.json`: switch both crons to `"script"` (`crons/forward_head_check.py:run`, every 3600 s; `crons/morning_digest.py:run`, `cron_expr "0 7 * * *"`), and drop `agent`/`message` from them. Bump `version` to `0.2.0`.
- `agents/omens-watch.json`: tools `["fs_read", "grep", "glob", "execute_bash", "thinking", "@kirocrew-core"]`, so the Cmd+K commands and chat can run the scripts. Its prompt should say the app folder is `~/.kiro/crew/apps/omens-watch`.
- Update the `contributes.commands` prompts to `cd ~/.kiro/crew/apps/omens-watch` first.
- Python tests in `test/test_crons.py` (`python3 -m unittest`): stub `subprocess.run` to return exit 0 with a new head, exit 0 with no new head, exit 2 and exit 1. Assert what `ctx.notify` receives, or that `Skip` is raised. Add `"test:py": "python3 -m unittest discover -s test -p 'test_*.py'"` to package.json, and make `npm test` run both suites.
- Update `skills/omens-watch/SKILL.md` and the README's "Install into Crew" and "How it runs" parts. Plain, short sentences.

## Acceptance criteria
- `npm test` passes (node and python suites).
- `kirocrew cron preview crons/forward_head_check.py:run` (run from the repo; the CLI is at `/Applications/KiroCrew.app/Contents/Resources/backend-dist/kirocrew-backend/bin/kirocrew`) prints a captured notification with an `ALERT:` or `OK:` verdict.
