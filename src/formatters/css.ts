import type { ExtractedComponent } from '../extractor/types';
import { collectReferencedKeyframes } from '../extractor/keyframes';
import { buildGoogleFontsUrl } from '../extractor/google-fonts';

export function renderCss(component: ExtractedComponent): string {
  const blocks: string[] = [];

  if (component.googleFonts.length > 0) {
    blocks.push(`@import url('${buildGoogleFontsUrl(component.googleFonts)}');`);
  }

  for (const face of component.fontFaces) {
    blocks.push(face);
  }

  const variables = component.cssVariables;
  if (Object.keys(variables).length > 0) {
    blocks.push(renderVariables(variables));
  }

  const plain = new Map<string, string[]>();
  const mediaBuckets = new Map<string, Map<string, string[]>>();

  for (const entry of component.styles) {
    let rules: Map<string, string[]>;
    if (entry.media) {
      rules = mediaBuckets.get(entry.media) ?? new Map<string, string[]>();
      mediaBuckets.set(entry.media, rules);
    } else {
      rules = plain;
    }
    append(rules, entry.selector, entry.declarations);
  }

  for (const [selector, declarations] of plain) {
    blocks.push(renderRule(selector, declarations));
  }

  for (const [media, bucket] of mediaBuckets) {
    const inner = Array.from(bucket)
      .map(([selector, declarations]) => indent(renderRule(selector, declarations), 2))
      .join('\n\n');
    blocks.push(`@media ${media} {\n${inner}\n}`);
  }

  for (const kf of collectReferencedKeyframes(component.styles, component.keyframes)) {
    blocks.push(kf);
  }

  return blocks.join('\n\n');
}

function renderVariables(variables: Record<string, string>): string {
  const body = Object.entries(variables)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join('\n');
  return `:root {\n${body}\n}`;
}

function append(map: Map<string, string[]>, selector: string, declarations: string): void {
  const list = map.get(selector) ?? [];
  list.push(declarations);
  map.set(selector, list);
}

function renderRule(selector: string, declarationsList: string[]): string {
  const declarations = declarationsList
    .flatMap((d) => splitDeclarations(d))
    .map((d) => d.trim())
    .filter(Boolean);
  const body = declarations.map((d) => `  ${d};`).join('\n');
  return `${selector} {\n${body}\n}`;
}

function splitDeclarations(cssText: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of cssText) {
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    if (ch === ';' && depth === 0) {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  if (current) out.push(current);
  return out;
}

function indent(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block.split('\n').map((l) => (l ? pad + l : l)).join('\n');
}
