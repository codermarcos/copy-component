import type { StyleEntry } from './types';
import type { SheetEntry } from './cross-origin';
import { getCanonicalGoogleFont, normalizeFontName } from './google-fonts';
import { findFontFacesFor } from './font-face';

const FONT_FAMILY_RE = /(?:^|[\s;])font-family\s*:\s*([^;]+)/gi;

const GENERIC_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy',
  'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded',
  'emoji', 'math', 'fangsong', 'inherit', 'initial', 'unset', 'revert',
]);

export function collectFonts(
  root: Element,
  rootClass: string,
  entries: StyleEntry[],
  sheets: SheetEntry[],
): {
  inheritedEntry: StyleEntry | null;
  googleFonts: string[];
  fontFaces: string[];
} {
  const rootHasFontFamily = entries.some(
    (entry) =>
      entry.selector === `.${rootClass}` &&
      !entry.media &&
      FONT_FAMILY_RE.test(entry.declarations),
  );

  let inheritedEntry: StyleEntry | null = null;
  if (!rootHasFontFamily) {
    const computed = getComputedStyle(root).fontFamily.trim();
    if (computed) {
      inheritedEntry = {
        selector: `.${rootClass}`,
        declarations: `font-family: ${computed}`,
      };
    }
  }

  const scanSource = inheritedEntry ? [...entries, inheritedEntry] : entries;
  const allNames = new Set<string>();
  for (const entry of scanSource) {
    FONT_FAMILY_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = FONT_FAMILY_RE.exec(entry.declarations))) {
      for (const name of parseFontFamilyList(match[1]!)) {
        allNames.add(name);
      }
    }
  }

  const googleFonts = new Set<string>();
  const nonGoogleNormalized = new Set<string>();
  for (const name of allNames) {
    const normalized = normalizeFontName(name);
    if (GENERIC_FAMILIES.has(normalized)) continue;
    const canonical = getCanonicalGoogleFont(name);
    if (canonical) googleFonts.add(canonical);
    else nonGoogleNormalized.add(normalized);
  }

  return {
    inheritedEntry,
    googleFonts: Array.from(googleFonts),
    fontFaces: findFontFacesFor(nonGoogleNormalized, sheets),
  };
}

function parseFontFamilyList(value: string): string[] {
  const out: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (const ch of value) {
    if (quote) {
      if (ch === quote) quote = null;
      else current += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === ',') {
      if (current.trim()) out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}
