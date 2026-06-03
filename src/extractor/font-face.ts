import type { SheetEntry } from './cross-origin';

export function findFontFacesFor(
  normalizedNames: Set<string>,
  sheets: SheetEntry[],
): string[] {
  if (normalizedNames.size === 0) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const { rules, baseHref } of sheets) {
    walk(rules, baseHref, normalizedNames, out, seen);
  }
  return out;
}

function walk(
  rules: CSSRuleList,
  baseHref: string | null,
  targets: Set<string>,
  out: string[],
  seen: Set<string>,
): void {
  for (const rule of Array.from(rules)) {
    if (
      rule instanceof CSSMediaRule ||
      rule instanceof CSSSupportsRule ||
      (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) ||
      (typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule)
    ) {
      walk(rule.cssRules, baseHref, targets, out, seen);
    } else if (rule instanceof CSSImportRule && rule.styleSheet) {
      try {
        walk(rule.styleSheet.cssRules, rule.styleSheet.href ?? baseHref, targets, out, seen);
      } catch {
        // Cross-origin imported sheet; handled by the cross-origin fetch path.
      }
    } else if (rule instanceof CSSFontFaceRule) {
      const family = rule.style.getPropertyValue('font-family').trim();
      if (!family) continue;
      const declared = family
        .split(',')
        .map((s) => s.trim().replace(/^["']|["']$/g, '').toLowerCase())
        .filter(Boolean);
      if (!declared.some((name) => targets.has(name))) continue;
      const resolved = resolveUrls(rule.cssText, baseHref);
      if (seen.has(resolved)) continue;
      seen.add(resolved);
      out.push(resolved);
    }
  }
}

function resolveUrls(cssText: string, baseHref: string | null): string {
  const base = baseHref ?? window.location.href;
  return cssText.replace(/url\(\s*(["']?)([^)"']+)\1\s*\)/g, (_match, quote, raw) => {
    const url = String(raw);
    if (url.startsWith('data:') || /^https?:/i.test(url) || url.startsWith('//')) {
      return `url(${quote}${url}${quote})`;
    }
    try {
      const abs = new URL(url, base).toString();
      return `url(${quote}${abs}${quote})`;
    } catch {
      return `url(${quote}${url}${quote})`;
    }
  });
}
