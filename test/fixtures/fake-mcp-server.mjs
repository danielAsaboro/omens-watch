// Test-only stdio JSON-RPC server. FAKE_MODE=hang never answers tools/call.
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

if (process.env.FAKE_PIDFILE) writeFileSync(process.env.FAKE_PIDFILE, String(process.pid));
const out = (m) => process.stdout.write(JSON.stringify(m) + '\n');
createInterface({ input: process.stdin }).on('line', (line) => {
  let m;
  try { m = JSON.parse(line); } catch { return; }
  if (m.method === 'initialize') {
    out({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'fake', version: '0' } } });
  } else if (m.method === 'tools/call') {
    if (process.env.FAKE_MODE === 'hang') return;
    out({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify({ tool: m.params.name, args: m.params.arguments }) }] } });
  }
});
setInterval(() => {}, 1000);
