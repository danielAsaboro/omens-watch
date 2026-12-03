import { createHash } from 'node:crypto';

export function eventId(event) {
  const payload = JSON.stringify([
    0,
    event.pubkey,
    event.created_at,
    event.kind,
    event.tags,
    event.content,
  ]);
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

export function isHeadEvent(event, pubkey) {
  if (!event || typeof event !== 'object') return false;
  if (event.pubkey !== pubkey) return false;
  if (typeof event.content !== 'string' || !/^[0-9a-f]{64}$/.test(event.content)) return false;
  try {
    return eventId(event) === event.id;
  } catch {
    return false;
  }
}

// perRelayResults: [{ relay, events: [event, ...] }, ...]
// Returns [{ event, relays: [relay, ...] }, ...] merged by event id.
export function dedupeEvents(perRelayResults) {
  const byId = new Map();
  for (const result of perRelayResults || []) {
    for (const event of result?.events || []) {
      if (!event || !event.id) continue;
      let entry = byId.get(event.id);
      if (!entry) {
        entry = { event, relays: [] };
        byId.set(event.id, entry);
      }
      if (!entry.relays.includes(result.relay)) entry.relays.push(result.relay);
    }
  }
  return [...byId.values()];
}

function fetchRelay(relay, pubkey, limit, timeoutMs) {
  return new Promise((resolve) => {
    const events = [];
    let status = null;
    let error;
    let ws;
    let timer;
    let done = false;
    const subId = 'omens-' + Math.random().toString(36).slice(2, 10);

    const finish = (s, err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      status = s;
      if (err) error = String(err);
      try {
        if (ws && ws.readyState === 1) ws.send(JSON.stringify(['CLOSE', subId]));
      } catch {}
      try {
        if (ws) ws.close();
      } catch {}
      const result = { relay, status, events };
      if (error !== undefined) result.error = error;
      resolve(result);
    };

    try {
      ws = new WebSocket(relay);
    } catch (e) {
      finish('error', e?.message || e);
      return;
    }
    timer = setTimeout(() => finish('timeout', 'timed out'), timeoutMs);
    ws.addEventListener('open', () => {
      try {
        ws.send(JSON.stringify(['REQ', subId, { authors: [pubkey], kinds: [1], limit }]));
      } catch (e) {
        finish('error', e?.message || e);
      }
    });
    ws.addEventListener('message', (msg) => {
      let data;
      try {
        data = JSON.parse(typeof msg.data === 'string' ? msg.data : String(msg.data));
      } catch {
        return;
      }
      if (!Array.isArray(data)) return;
      if (data[0] === 'EVENT' && data[1] === subId && data[2]) events.push(data[2]);
      else if (data[0] === 'EOSE' && data[1] === subId) finish('ok');
    });
    ws.addEventListener('error', (e) => finish('error', e?.message || 'websocket error'));
    ws.addEventListener('close', () => finish('error', 'closed before EOSE'));
  });
}

export async function fetchHeads({ relays, pubkey, limit = 10, timeoutMs = 8000 } = {}) {
  const results = await Promise.all(
    (relays || []).map((relay) =>
      fetchRelay(relay, pubkey, limit, timeoutMs).catch((e) => ({
        relay,
        status: 'error',
        events: [],
        error: String(e?.message || e),
      })),
    ),
  );
  const valid = results.map((r) => ({
    relay: r.relay,
    events: r.events.filter((ev) => isHeadEvent(ev, pubkey)),
  }));
  const heads = dedupeEvents(valid)
    .map(({ event, relays: rs }) => ({ ...event, relays: rs }))
    .sort((a, b) => b.created_at - a.created_at);
  return { relays: results, heads };
}
