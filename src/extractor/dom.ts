const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

export function serializeHtml(root: Element, classMap: Map<Element, string>): string {
  return renderNode(root, classMap, 0);
}

function renderNode(node: Node, classMap: Map<Element, string>, depth: number): string {
  const indent = '  '.repeat(depth);

  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? '';
    if (!text.trim()) return '';
    return indent + escapeText(text.trim());
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return '';

  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const cls = classMap.get(el);
  const attrs = renderAttributes(el, cls);

  if (VOID_ELEMENTS.has(tag)) {
    return `${indent}<${tag}${attrs} />`;
  }

  const children = Array.from(el.childNodes)
    .map((c) => renderNode(c, classMap, depth + 1))
    .filter((s) => s.length > 0);

  if (children.length === 0) {
    return `${indent}<${tag}${attrs}></${tag}>`;
  }

  const onlyText = children.length === 1 && !hasElementChildren(el);
  if (onlyText) {
    return `${indent}<${tag}${attrs}>${children[0]!.trim()}</${tag}>`;
  }

  return `${indent}<${tag}${attrs}>\n${children.join('\n')}\n${indent}</${tag}>`;
}

function hasElementChildren(element: Element): boolean {
  for (const child of Array.from(element.childNodes)) {
    if (child.nodeType === Node.ELEMENT_NODE) return true;
  }
  return false;
}

function renderAttributes(element: Element, generatedClass: string | undefined): string {
  const parts: string[] = [];
  const skipClass = generatedClass !== undefined;
  for (const attr of Array.from(element.attributes)) {
    if (skipClass && attr.name === 'class') continue;
    if (attr.name === 'style') continue;
    parts.push(`${attr.name}="${escapeAttr(attr.value)}"`);
  }
  if (generatedClass) parts.unshift(`class="${generatedClass}"`);
  return parts.length ? ' ' + parts.join(' ') : '';
}

function escapeText(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}
