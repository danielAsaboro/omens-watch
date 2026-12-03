#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { callTool } from './lib/mcp-stdio.mjs';
import { renderDigest } from './lib/render-digest.mjs';
import { checkHonesty } from './lib/honesty.mjs';

async function main() {
  const command = process.env.OMENS_MCP_CMD || 'pnpm --silent exec tsx skeleton/mcp/server.ts';
  const cwd = process.env.OMENS_DIR || join(homedir(), 'development', 'kiroween');
  const dataDir = process.env.OMENS_WATCH_DATA ? resolve(process.env.OMENS_WATCH_DATA) : resolve('data');

  const result = await callTool({ command, cwd, tool: 'what_is_lining_up', arguments: {} });
  if (result?.isError) throw new Error('what_is_lining_up returned an error');
  const text = (result?.content || [])
    .filter((c) => c?.type === 'text')
    .map((c) => c.text)
    .join('');
  if (!text) throw new Error('what_is_lining_up returned no text content');
  const data = JSON.parse(text);

  const date = new Date().toISOString().slice(0, 10);
  const md = renderDigest(data, date);
  const failures = checkHonesty(md);
  if (failures.length) {
    for (const f of failures) console.error(`honesty: ${f}`);
    return 3;
  }

  const dir = join(dataDir, 'digests');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${date}.md`), md);
  process.stdout.write(md);
  return 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(`error: ${err?.message || err}`);
    process.exit(1);
  },
);
