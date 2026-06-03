const PREFIX = 'cc';

export function assignClassNames(root: Element): Map<Element, string> {
  const map = new Map<Element, string>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let index = 0;
  let node: Node | null = walker.currentNode;
  while (node) {
    if (node instanceof Element) {
      map.set(node, `${PREFIX}-${index++}`);
    }
    node = walker.nextNode();
  }
  return map;
}
