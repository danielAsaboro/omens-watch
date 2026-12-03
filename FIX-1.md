# Omens Watch fix 1: render the real what_is_lining_up shape

## Problem
`node scripts/digest.mjs` against the real Omens MCP server prints tell lines without tell names and says "not graded yet" for the graded question. `scripts/lib/render-digest.mjs` guesses field names (`q.graded`, `q.title`, numeric `q.gap`, `t.name`, `t.source`) that the server does not send. The real output is saved in `test/fixtures/lining-up-live.json`.

The real shape is:
- `question.status` is `'graded'` or `'ungraded'`.
- `question.gap` is `null` or an object `{ points, tells, market, hour }`. All three numbers are already in points (percent), not fractions.
- `question.leadSource` is `null` or `{ tell, weight }`. `question.leadSourceNote` may explain a null.
- Each tell is `{ tell, state, verdict, n, rows, lowN, weight }`. `tell` is the name.

## Requirements
- Graded question with a gap: print `Gap: <points> points (tells <tells>% vs market <market>%) · n=<n>`, where n is the largest `n` among the question's tells. Then `Lead source: <tell> (weight <w>) · n=<n of that tell>`, or, when `leadSource` is null, the `leadSourceNote` text.
- Ungraded question: `not graded yet`.
- One line per tell: `- <tell>: <verdict> · n=<n>` plus ` · low n` when `lowN`, plus ` · <state>` when the state is not `Live`.
- Keep the honesty check and footer. The digest built from `test/fixtures/lining-up-live.json` must pass `checkHonesty`.
- Update `test/fixtures/lining-up.json` and `test/digest.test.mjs` to the real shape. Add a test that renders `lining-up-live.json` and checks it contains `fresh-wallets: killed · n=96`, `Gap: -1.8 points` and passes the honesty check.
- Remove the empty `.gitkeep` files in folders that now have files.

## Acceptance criteria
- `npm test` passes.
- `OMENS_DIR=/Users/MAC/development/kiroween node scripts/digest.mjs` prints tell names and the gap of the first graded question, and exits 0.
