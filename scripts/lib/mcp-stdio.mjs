import { spawn } from 'node:child_process';

// Call one MCP tool over stdio (newline-delimited JSON-RPC 2.0).
// `command` may be a shell string (e.g. OMENS_MCP_CMD) when `args` is omitted,
// or an executable with an `args` array.
export function callTool({
  command,
  args,
  cwd,
  env,
  tool,
  arguments: toolArgs = {},
  timeoutMs = 60000,
}) {
  return new Promise((resolve, reject) => {
    let child;
    let settled = false;
    let buf = '';
    let stderr = '';
    const pending = new Map();
    let nextId = 1;

    const opts = { cwd, env: env ? { ...process.env, ...env } : process.env, stdio: ['pipe', 'pipe', 'pipe'] };
    try {
      child = Array.isArray(args)
        ? spawn(command, args, opts)
        : spawn(command, { ...opts, shell: true });
    } catch (e) {
      reject(e);
      return;
    }

    const finish = (err, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      for (const p of pending.values()) p.reject(err || new Error('closed'));
      pending.clear();
      try { child.stdin.end(); } catch {}
      try { child.kill('SIGKILL'); } catch {}
      if (err) reject(err);
      else resolve(value);
    };

    const timer = setTimeout(
      () => finish(new Error(`mcp call timed out after ${timeoutMs}ms`)),
      timeoutMs,
    );

    const send = (msg) => {
      try { child.stdin.write(JSON.stringify(msg) + '\n'); } catch (e) { finish(e); }
    };
    const request = (method, params) =>
      new Promise((res, rej) => {
        const id = nextId++;
        pending.set(id, { resolve: res, reject: rej });
        send({ jsonrpc: '2.0', id, method, params });
      });

    child.on('error', (e) => finish(e));
    child.on('exit', (code, sig) =>
      finish(new Error(`mcp server exited early (code ${code}, signal ${sig})${stderr ? `: ${stderr.slice(-300)}` : ''}`)),
    );
    child.stderr.on('data', (d) => { stderr += d; if (stderr.length > 4000) stderr = stderr.slice(-4000); });
    child.stdin.on('error', () => {});
    child.stdout.on('data', (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id === undefined || !pending.has(msg.id)) continue;
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) {
          p.reject(new Error(`json-rpc error ${msg.error.code}: ${msg.error.message}`));
        } else {
          p.resolve(msg.result);
        }
      }
    });

    (async () => {
      await request('initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'omens-watch', version: '0.1.0' },
      });
      send({ jsonrpc: '2.0', method: 'notifications/initialized' });
      return request('tools/call', { name: tool, arguments: toolArgs });
    })().then((r) => finish(null, r), (e) => finish(e));
  });
}
