export const FOOTER = 'Signals only. Not trading advice.';

const BANNED = /\b(buy|sell|bet|trade|long|short|invest|profit)\b/i;
const TELL_OR_GAP = /\b(tells?|gaps?)\b/i;

export function checkHonesty(markdown) {
  const failures = [];
  const lines = String(markdown ?? '').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.replace(/\r$/, '');
    const num = i + 1;
    if (TELL_OR_GAP.test(line) && /\d/.test(line) && !/\bn=/.test(line)) {
      failures.push(`line ${num}: number without n= : ${line.trim()}`);
    }
    if (line.trim() !== FOOTER) {
      const m = line.match(BANNED);
      if (m) failures.push(`line ${num}: banned word "${m[1].toLowerCase()}": ${line.trim()}`);
    }
  });
  return failures;
}
