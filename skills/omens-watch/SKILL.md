---
name: omens-watch
description: Check the Omens forward-log chain head on Nostr and write the morning digest of what is lining up.
triggers: [omens, forward log, chain head, digest, lining up]
---

# Omens Watch

First `cd ~/.kiro/crew/apps/omens-watch`. Then run the scripts. The hourly and morning crons run the same scripts on their own, with no agent.

## Check the chain head

```
node scripts/check-head.mjs
```

It reads the newest head note from the three relays.

| Exit | Meaning |
|------|---------|
| 0 | OK. A head is fresh. |
| 2 | ALERT. No head for more than the max age. |
| 1 | Error. |

- Report the verdict line verbatim.
- On exit 2, raise an alert in chat. Put the verdict line first.
- Options: `--max-age-hours <n>` (default 3), `--json`, `--state <file>`.

## Write the digest

```
node scripts/digest.mjs
```

It calls the Omens tool `what_is_lining_up` and writes a short Markdown digest.

| Exit | Meaning |
|------|---------|
| 0 | Digest written. |
| 3 | Honesty check failed. |
| 1 | Error. |

On exit 3, show the failure lines. Do not publish the digest.

## Honesty rules

- Signals only. Never trading advice.
- Every number carries its n (settled markets scored).
- Describe wallets only by age, size and timing.
- Never use trending news topics as hooks.
- Keep messages short and plain.
- Read only. Never touch any Nostr secret key.
