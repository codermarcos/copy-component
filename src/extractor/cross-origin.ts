export type SheetEntry = {
  rules: CSSRuleList;
  baseHref: string | null;
};

const REL_URL_RE = /url\(\s*(["']?)([^)"']+)\1\s*\)/g;

export async function enumerateStylesheets(): Promise<SheetEntry[]> {
  const out: SheetEntry[] = [];
  const crossOriginUrls: string[] = [];

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      out.push({ rules, baseHref: sheet.href });
    } catch {
      if (sheet.href) crossOriginUrls.push(sheet.href);
    }
  }

  if (crossOriginUrls.length > 0) {
    const unique = Array.from(new Set(crossOriginUrls));
    const fetched = await Promise.all(unique.map(fetchSheet));
    for (const entry of fetched) {
      if (entry) out.push(entry);
    }
  }

  return out;
}

async function fetchSheet(href: string): Promise<SheetEntry | null> {
  try {
    const response = await fetch(href, { credentials: 'omit' });
    if (!response.ok) return null;
    const text = await response.text();
    const rewritten = rewriteRelativeUrls(text, href);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(rewritten);
    return { rules: sheet.cssRules, baseHref: href };
  } catch {
    return null;
  }
}

function rewriteRelativeUrls(cssText: string, baseHref: string): string {
  return cssText.replace(REL_URL_RE, (_match, quote: string, raw: string) => {
    const url = String(raw);
    if (url.startsWith('data:') || /^https?:/i.test(url) || url.startsWith('//')) {
      return `url(${quote}${url}${quote})`;
    }
    try {
      return `url(${quote}${new URL(url, baseHref).toString()}${quote})`;
    } catch {
      return `url(${quote}${url}${quote})`;
    }
  });
}
