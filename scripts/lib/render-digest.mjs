import { FOOTER, checkHonesty } from './honesty.mjs';

function num(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function tellLine(t) {
  const n = num(t?.n) ?? 0;
  const name = t?.tell ?? 'unknown';
  const verdict = t?.verdict ?? 'unknown';
  const state = t?.state && t.state !== 'Live' ? ` · ${t.state}` : '';
  return `- ${name}: ${verdict} · n=${n}${t?.lowN ? ' · low n' : ''}${state}`;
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
    const gap = q?.gap && typeof q.gap === 'object' ? q.gap : null;
    if (q?.status !== 'graded' || gap === null || num(gap.points) === null) {
      out.push('not graded yet');
    } else {
      // Gap values are already in points (percent).
      const n = Math.max(0, ...tells.map((t) => num(t?.n) ?? 0));
      out.push(`Gap: ${gap.points} points (tells ${gap.tells}% vs market ${gap.market}%) · n=${n}`);
      const ls = q.leadSource;
      if (ls && ls.tell) {
        const lead = tells.find((t) => t?.tell === ls.tell);
        out.push(`Lead source: ${ls.tell} (weight ${ls.weight}) · n=${num(lead?.n) ?? 0}`);
      } else if (q.leadSourceNote) {
        out.push(String(q.leadSourceNote));
      }
    }
    if (tells.length) out.push('', ...tells.map(tellLine));
    out.push('');
  });

  out.push(FOOTER, '');
  return out.join('\n');
}
