import type { ExtractedComponent } from '../extractor/types';
import { cssPropertyToTailwind } from './tailwind-map';

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const REACT_ATTR_MAP: Record<string, string> = {
  class: 'className',
  for: 'htmlFor',
  tabindex: 'tabIndex',
  readonly: 'readOnly',
  maxlength: 'maxLength',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  contenteditable: 'contentEditable',
};

type ClassInfo = { classes: string[]; inlineStyle: Record<string, string> };

export function toTailwindJSX(component: ExtractedComponent): string {
  const perElement = buildPerElementDeclarations(component);
  const root = firstElement(component.classMap);
  if (!root) return '';
  const rootInfo = perElement.get(root);
  if (rootInfo) {
    for (const [name, value] of Object.entries(component.cssVariables)) {
      rootInfo.inlineStyle[name] = value;
    }
  }
  return renderJSX(root, perElement, 0);
}

function firstElement(classMap: Map<Element, string>): Element | null {
  const iter = classMap.keys().next();
  return iter.done ? null : iter.value;
}

function buildPerElementDeclarations(component: ExtractedComponent): Map<Element, ClassInfo> {
  const byClass = new Map<string, Array<[string, string]>>();

  for (const entry of component.styles) {
    if (entry.media) continue;
    if (!entry.selector.match(/^\.cc-\d+$/)) continue;
    const cls = entry.selector.slice(1);
    const decls = byClass.get(cls) ?? [];
    for (const decl of entry.declarations.split(';')) {
      const [prop, ...rest] = decl.split(':');
      if (!prop || rest.length === 0) continue;
      decls.push([prop.trim(), rest.join(':').trim()]);
    }
    byClass.set(cls, decls);
  }

  const out = new Map<Element, ClassInfo>();
  for (const [el, cls] of component.classMap) {
    const decls = byClass.get(cls) ?? [];
    const classes: string[] = [];
    const inlineStyle: Record<string, string> = {};
    for (const [prop, value] of decls) {
      const cleanValue = value.replace(/\s*!important\s*$/, '');
      const tailwind = cssPropertyToTailwind(prop, cleanValue);
      if (tailwind) classes.push(tailwind);
      else inlineStyle[toCamelCase(prop)] = cleanValue;
    }
    out.set(el, { classes: dedupe(classes), inlineStyle });
  }
  return out;
}

function dedupe(list: string[]): string[] {
  return Array.from(new Set(list));
}

function renderJSX(node: Node, info: Map<Element, ClassInfo>, depth: number): string {
  const indent = '  '.repeat(depth);

  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').trim();
    return text ? indent + escapeJsxText(text) : '';
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const { classes, inlineStyle } = info.get(el) ?? { classes: [], inlineStyle: {} };
  const attrs = renderJsxAttrs(el, classes, inlineStyle);

  if (VOID_ELEMENTS.has(tag)) {
    return `${indent}<${tag}${attrs} />`;
  }

  const children = Array.from(el.childNodes)
    .map((c) => renderJSX(c, info, depth + 1))
    .filter((s) => s.length > 0);

  if (children.length === 0) return `${indent}<${tag}${attrs} />`;
  return `${indent}<${tag}${attrs}>\n${children.join('\n')}\n${indent}</${tag}>`;
}

function renderJsxAttrs(
  el: Element,
  classes: string[],
  inlineStyle: Record<string, string>,
): string {
  const parts: string[] = [];
  for (const attr of Array.from(el.attributes)) {
    if (attr.name === 'class' || attr.name === 'style') continue;
    const name = REACT_ATTR_MAP[attr.name] ?? attr.name;
    parts.push(`${name}="${escapeAttr(attr.value)}"`);
  }
  if (classes.length) parts.push(`className="${classes.join(' ')}"`);
  if (Object.keys(inlineStyle).length) {
    const styleStr = Object.entries(inlineStyle)
      .map(([k, v]) => `${formatStyleKey(k)}: ${JSON.stringify(v)}`)
      .join(', ');
    parts.push(`style={{ ${styleStr} }}`);
  }
  return parts.length ? ' ' + parts.join(' ') : '';
}

function toCamelCase(prop: string): string {
  if (prop.startsWith('--')) return prop;
  return prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

function formatStyleKey(key: string): string {
  return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key);
}

function escapeAttr(s: string): string {
  return s.replace(/"/g, '&quot;');
}

function escapeJsxText(s: string): string {
  return s.replace(/[{}]/g, (c) => `{'${c}'}`);
}
