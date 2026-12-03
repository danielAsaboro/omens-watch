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
