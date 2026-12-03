import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function readPrevHead(stateFile) {
  try {
    return JSON.parse(readFileSync(stateFile, 'utf8')).head ?? null;
  } catch {
    return null;
  }
}

export function isNewHead(head, prev) {
  return head !== null && head !== undefined && head !== prev;
}

export function writeState(stateFile, head, checkedAt) {
  mkdirSync(dirname(resolve(stateFile)), { recursive: true });
  writeFileSync(stateFile, JSON.stringify({ head, checkedAt }, null, 2) + '\n');
}

export function appendCheck(stateFile, record) {
  const dir = dirname(resolve(stateFile));
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, 'checks.jsonl'), JSON.stringify(record) + '\n');
}
