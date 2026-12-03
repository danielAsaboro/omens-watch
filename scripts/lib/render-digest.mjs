import { FOOTER, checkHonesty } from './honesty.mjs';

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

// Gap arrives as a fraction (0.12). Show it in points (12).
function toPoints(gap) {
  const p = Math.round(gap * 1000) / 10;
  return Object.is(p, -0) ? 0 : p;
}

function tellLine(t) {
  const n = num(t?.n) ?? 0;
  const label = t?.verdict ?? t?.name ?? 'unknown';
  return `- ${label} · n=${n}${t?.lowN ? ' · low n' : ''}`;
}

export function renderDigest(data, date) {
  const out = [`# Omens digest ${date}`, ''];
  const asOf = data?.asOf;
  out.push(asOf && asOf.hour != null ? `as of: ${asOf.hour}` : 'as of: unknown', '');
  if (data?.note) {
    // Server note is free text. Keep it only if it passes the honesty rules.
    const note = String(data.note).replace(/\s*\n\s*/g, ' ').trim();
    if (note && checkHonesty(note).length === 0) out.push(note, '');
  }

  const questions = Array.isArray(data?.questions) ? data.questions : [];
  questions.forEach((q, i) => {
    out.push(`## ${q?.title ?? q?.question ?? q?.id ?? `Question ${i + 1}`}`, '');
    const tells = Array.isArray(q?.tells) ? q.tells : [];
    const gap = num(q?.gap);
    if (q?.graded === false || gap === null) {
      out.push('not graded yet');
    } else {
      const lead = tells.find((t) => t?.source === q.leadSource) ?? tells[0];
      const n = num(q?.leadN) ?? num(lead?.n) ?? 0;
      out.push(`Gap: ${toPoints(gap)} points (tells vs market) · n=${n}`);
      if (q.leadSource) out.push(`Lead source: ${q.leadSource}`);
    }
    if (tells.length) out.push('', ...tells.map(tellLine));
    out.push('');
  });

  out.push(FOOTER, '');
  return out.join('\n');
}
