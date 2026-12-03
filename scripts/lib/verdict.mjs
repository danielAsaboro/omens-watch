// results: [{ relay, status: 'ok'|'timeout'|'error', events: [{content, created_at, ...}] }]
// now: unix seconds.

export function formatAge(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h}h ${m}m`;
}

function newestOf(result) {
  let best = null;
  for (const e of result?.events || []) {
    if (!e || typeof e.created_at !== 'number') continue;
    if (!best || e.created_at > best.created_at) best = e;
  }
  return best;
}

export function relayLine(result, now) {
  const status = result?.status === 'timeout' ? 'timeout' : result?.status === 'error' ? 'error' : 'ok';
  const name = result?.relay ?? 'unknown';
  if (status !== 'ok') return `${name}: ${status}, newest head age n/a`;
  const newest = newestOf(result);
  if (!newest) return `${name}: ok, newest head age none`;
  return `${name}: ok, newest head age ${formatAge(now - newest.created_at)}`;
}

export function computeVerdict({ results, now, maxAgeHours = 3 }) {
  const list = results || [];
  const total = list.length || 3;
  const answered = list.filter((r) => r && (r.status === undefined || r.status === 'ok'));
  let newest = null;
  for (const r of answered) {
    const e = newestOf(r);
    if (e && (!newest || e.created_at > newest.created_at)) newest = e;
  }
  if (!newest) {
    return {
      verdict: 'ALERT',
      line: 'ALERT: no relay answered.',
      ageSeconds: null,
      head: null,
      seenOn: 0,
      total,
    };
  }
  const head = newest.content;
  const seenOn = answered.filter((r) => (r.events || []).some((e) => e?.content === head)).length;
  const ageSeconds = Math.max(0, now - newest.created_at);
  const hash8 = head.slice(0, 8);
  if (ageSeconds > maxAgeHours * 3600) {
    const iso = new Date(newest.created_at * 1000).toISOString();
    return {
      verdict: 'ALERT',
      line: `ALERT: no head for ${formatAge(ageSeconds)} (limit ${maxAgeHours}h). Last head ${hash8} at ${iso}, seen on ${seenOn}/${total} relays.`,
      ageSeconds,
      head,
      seenOn,
      total,
    };
  }
  return {
    verdict: 'OK',
    line: `OK: newest head ${hash8} is ${formatAge(ageSeconds)} old, seen on ${seenOn}/${total} relays.`,
    ageSeconds,
    head,
    seenOn,
    total,
  };
}
