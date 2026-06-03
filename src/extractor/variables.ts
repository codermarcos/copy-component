import type { StyleEntry } from './types';
import type { SheetEntry } from './cross-origin';

const VAR_RE = /var\(\s*(--[A-Za-z_][\w-]*)(?:\s*,\s*[^)]*)?\s*\)/g;

export function collectCssVariables(
  entries: StyleEntry[],
  root: Element,
  sheets: SheetEntry[],
): Record<string, string> {
  const seeds = new Set<string>();
  for (const entry of entries) {
    for (const match of entry.declarations.matchAll(VAR_RE)) {
      seeds.add(match[1]!);
    }
  }
  if (seeds.size === 0) return {};

  const definitions = collectDefinitions(root, sheets);
  const rootStyle = getComputedStyle(root);
  const resolved: Record<string, string> = {};
  const queue: string[] = Array.from(seeds);
  const visited = new Set<string>();

  while (queue.length > 0) {
    const name = queue.shift()!;
    if (visited.has(name)) continue;
    visited.add(name);

    const authored = definitions[name];
    const value = (authored ?? rootStyle.getPropertyValue(name)).trim();
    if (!value) continue;
    resolved[name] = value;

    for (const match of value.matchAll(VAR_RE)) {
      const dep = match[1]!;
      if (!visited.has(dep)) queue.push(dep);
    }
  }

  return resolved;
}

function collectDefinitions(root: Element, sheets: SheetEntry[]): Record<string, string> {
  const ancestors: Element[] = [];
  let el: Element | null = root;
  while (el) {
    ancestors.push(el);
    el = el.parentElement;
  }

  const defs: Record<string, string> = {};

  for (const { rules } of sheets) {
    walkRules(rules, ancestors, defs);
  }

  for (const anc of ancestors) {
    if (!(anc instanceof HTMLElement)) continue;
    for (let i = 0; i < anc.style.length; i++) {
      const prop = anc.style.item(i);
      if (prop.startsWith('--')) {
        defs[prop] = anc.style.getPropertyValue(prop).trim();
      }
    }
  }

  return defs;
}

function walkRules(
  rules: CSSRuleList,
  ancestors: Element[],
  defs: Record<string, string>,
): void {
  for (const rule of Array.from(rules)) {
    if (
      rule instanceof CSSMediaRule ||
      rule instanceof CSSSupportsRule ||
      (typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule) ||
      (typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule)
    ) {
      walkRules(rule.cssRules, ancestors, defs);
    } else if (rule instanceof CSSImportRule && rule.styleSheet) {
      try {
        walkRules(rule.styleSheet.cssRules, ancestors, defs);
      } catch {
        // Cross-origin imported sheet; fetched separately.
      }
    } else if (rule instanceof CSSStyleRule) {
      if (!hasCustomProperties(rule.style)) continue;
      if (!selectorMatchesAny(rule.selectorText, ancestors)) continue;
      for (let i = 0; i < rule.style.length; i++) {
        const prop = rule.style.item(i);
        if (prop.startsWith('--')) {
          defs[prop] = rule.style.getPropertyValue(prop).trim();
        }
      }
    }
  }
}

function hasCustomProperties(style: CSSStyleDeclaration): boolean {
  for (let i = 0; i < style.length; i++) {
    if (style.item(i).startsWith('--')) return true;
  }
  return false;
}

function selectorMatchesAny(selectorList: string, elements: Element[]): boolean {
  const parts = selectorList.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    for (const el of elements) {
      try {
        if (el.matches(part)) return true;
      } catch {
        // Invalid/unsupported selector syntax — skip
      }
    }
  }
  return false;
}
