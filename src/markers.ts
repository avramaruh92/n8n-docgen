// Generated text lives between two marker comments. Everything outside them
// is yours and survives every run.

export const START = "<!-- n8n-docgen:start (generated: edits between these markers are replaced) -->";
export const END = "<!-- n8n-docgen:end -->";

const START_RE = /<!--\s*n8n-docgen:start\b[^>]*-->/;
const END_RE = /<!--\s*n8n-docgen:end\s*-->/;

export function block(generated: string): string {
  return `${START}\n${generated.trimEnd()}\n${END}`;
}

/**
 * The new file text: `existing` with its marked block replaced, or with the
 * block appended when it has no markers yet. A new file is the block alone.
 */
export function merge(existing: string | undefined, generated: string): string {
  const b = block(generated);
  if (existing === undefined || existing.trim() === "") return `${b}\n`;
  const start = START_RE.exec(existing);
  const end = END_RE.exec(existing);
  if (start && end && end.index > start.index) {
    return existing.slice(0, start.index) + b + existing.slice(end.index + end[0].length);
  }
  return `${existing.trimEnd()}\n\n${b}\n`;
}
