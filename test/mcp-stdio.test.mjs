import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callTool } from '../scripts/lib/mcp-stdio.mjs';

const server = fileURLToPath(new URL('./fixtures/fake-mcp-server.mjs', import.meta.url));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pidFile = () => join(mkdtempSync(join(tmpdir(), 'mcp-')), 'pid');

async function assertDead(file) {
  const pid = Number(readFileSync(file, 'utf8'));
  for (let i = 0; i < 20 && alive(pid); i++) await sleep(50);
  assert.equal(alive(pid), false);
}

test('returns the parsed tool result and kills the child', async () => {
  const f = pidFile();
  const res = await callTool({
    command: process.execPath, args: [server], env: { FAKE_PIDFILE: f },
    tool: 'what_is_lining_up', arguments: { hours: 2 }, timeoutMs: 5000,
  });
  assert.equal(res.content[0].type, 'text');
  assert.deepEqual(JSON.parse(res.content[0].text), { tool: 'what_is_lining_up', args: { hours: 2 } });
  await assertDead(f);
});

test('a hanging server rejects on timeout and the child is killed', async () => {
  const f = pidFile();
  await assert.rejects(
    callTool({ command: process.execPath, args: [server], env: { FAKE_MODE: 'hang', FAKE_PIDFILE: f }, tool: 't', timeoutMs: 400 }),
    /timed out/,
  );
  await assertDead(f);
});
