import type { StyleEntry } from "./types";

export function collectInlineStyles(
  elements: Element[],
  classMap: Map<Element, string>,
): StyleEntry[] {
  const entries: StyleEntry[] = [];
  for (const element of elements) {
    if (!(element instanceof HTMLElement)) continue;
    const declarations = element.style.cssText.trim();
    if (!declarations) continue;
    const className = classMap.get(element);
    if (!className) continue;
    entries.push({ selector: `.${className}`, declarations });
  }
  return entries;
}
