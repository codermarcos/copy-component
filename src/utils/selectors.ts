const PSEUDO_RE = /::?[a-zA-Z][a-zA-Z0-9-]*(\([^)]*\))?/g;

export type SelectorParts = {
  base: string;
  pseudos: string;
};

export function splitSelector(selectorPart: string): SelectorParts {
  const pseudos: string[] = [];
  const base = selectorPart.replace(PSEUDO_RE, (match) => {
    if (match.startsWith('::')) {
      pseudos.push(match);
      return '';
    }
    const name = match.slice(1).split('(')[0]!.toLowerCase();
    if (STRUCTURAL_PSEUDOS.has(name)) return match;
    pseudos.push(match);
    return '';
  });
  return { base: base.trim(), pseudos: pseudos.join('') };
}

const STRUCTURAL_PSEUDOS = new Set([
  'not',
  'is',
  'where',
  'has',
  'root',
  'first-child',
  'last-child',
  'nth-child',
  'nth-of-type',
  'nth-last-child',
  'nth-last-of-type',
  'first-of-type',
  'last-of-type',
  'only-child',
  'only-of-type',
  'empty',
  'scope',
]);

export function safeMatches(element: Element, selector: string): boolean {
  if (!selector) return false;
  try {
    return element.matches(selector);
  } catch {
    return false;
  }
}
