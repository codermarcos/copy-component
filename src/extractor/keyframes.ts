import type { StyleEntry } from './types';

const ANIMATION_NAME_RE = /(?:^|[\s,;])animation(?:-name)?\s*:\s*([^;]+)/gi;

export function collectReferencedKeyframes(
  entries: StyleEntry[],
  keyframes: Map<string, string>,
): string[] {
  if (keyframes.size === 0) return [];
  const referenced = new Set<string>();

  for (const entry of entries) {
    const { declarations } = entry;
    let match: RegExpExecArray | null;
    ANIMATION_NAME_RE.lastIndex = 0;
    while ((match = ANIMATION_NAME_RE.exec(declarations))) {
      const value = match[1]!;
      for (const token of value.split(/[\s,]+/)) {
        const name = token.trim();
        if (keyframes.has(name)) referenced.add(name);
      }
    }
  }

  const out: string[] = [];
  for (const name of referenced) {
    const css = keyframes.get(name);
    if (css) out.push(css);
  }
  return out;
}
