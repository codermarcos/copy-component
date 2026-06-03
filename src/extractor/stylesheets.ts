import type { StyleEntry } from './types';
import type { SheetEntry } from './cross-origin';
import { safeMatches, splitSelector } from '../utils/selectors';

type Context = {
  elements: Element[];
  classMap: Map<Element, string>;
  entries: StyleEntry[];
  keyframes: Map<string, string>;
};

export function collectRules(
  elements: Element[],
  classMap: Map<Element, string>,
  sheets: SheetEntry[],
): { entries: StyleEntry[]; keyframes: Map<string, string> } {
  const ctx: Context = { elements, classMap, entries: [], keyframes: new Map() };
  for (const { rules } of sheets) {
    walk(rules, undefined, ctx);
  }
  return { entries: ctx.entries, keyframes: ctx.keyframes };
}

function walk(rules: CSSRuleList, media: string | undefined, ctx: Context): void {
  for (const rule of Array.from(rules)) {
    if (rule instanceof CSSMediaRule) {
      const condition = rule.conditionText;
      const combined = media ? `${media} and ${condition}` : condition;
      walk(rule.cssRules, combined, ctx);
    } else if (rule instanceof CSSSupportsRule) {
      walk(rule.cssRules, media, ctx);
    } else if (isLayerBlock(rule) || isContainer(rule)) {
      walk(rule.cssRules, media, ctx);
    } else if (rule instanceof CSSImportRule && rule.styleSheet) {
      try {
        walk(rule.styleSheet.cssRules, media, ctx);
      } catch {
        // Imported sheet is cross-origin; it's handled separately via cross-origin fetch.
      }
    } else if (rule instanceof CSSStyleRule) {
      handleStyleRule(rule, media, ctx);
    } else if (rule instanceof CSSKeyframesRule) {
      ctx.keyframes.set(rule.name, rule.cssText);
    }
  }
}

function isLayerBlock(rule: CSSRule): rule is CSSRule & { cssRules: CSSRuleList } {
  return typeof CSSLayerBlockRule !== 'undefined' && rule instanceof CSSLayerBlockRule;
}

function isContainer(rule: CSSRule): rule is CSSRule & { cssRules: CSSRuleList } {
  return typeof CSSContainerRule !== 'undefined' && rule instanceof CSSContainerRule;
}

function handleStyleRule(rule: CSSStyleRule, media: string | undefined, ctx: Context): void {
  const declarations = rule.style.cssText.trim();
  if (!declarations) return;

  const parts = splitSelectorList(rule.selectorText);
  const matchedSelectors: string[] = [];

  for (const part of parts) {
    const { base, pseudos } = splitSelector(part);
    if (!base) continue;
    for (const element of ctx.elements) {
      if (!safeMatches(element, base)) continue;
      const cls = ctx.classMap.get(element);
      if (!cls) continue;
      matchedSelectors.push(`.${cls}${pseudos}`);
    }
  }

  if (matchedSelectors.length === 0) return;

  const unique = Array.from(new Set(matchedSelectors));
  ctx.entries.push({
    selector: unique.join(', '),
    declarations,
    media,
  });
}

function splitSelectorList(selector: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of selector) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}
