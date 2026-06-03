export const PARENT_MENU_ID = 'copy-component-root';
export const PARENT_MENU_TITLE = 'Copy Component';

export const MENU_ITEMS = [
  { id: 'copy-component-html', title: 'HTML' },
  { id: 'copy-component-markdown', title: 'Markdown' },
  { id: 'copy-component-tailwind', title: 'JSX + Tailwind' },
  { id: 'copy-component-web-component', title: 'Web Component' },
] as const satisfies ReadonlyArray<{ id: string; title: string }>;

export type MenuItemId = (typeof MENU_ITEMS)[number]['id'];

export type CopyComponentMessage = {
  type: 'copy-component';
  format: MenuItemId;
};

const MENU_ITEM_IDS: ReadonlySet<string> = new Set(MENU_ITEMS.map((i) => i.id));

export function isMenuItemId(value: unknown): value is MenuItemId {
  return typeof value === 'string' && MENU_ITEM_IDS.has(value);
}

export function isCopyComponentMessage(value: unknown): value is CopyComponentMessage {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return m.type === 'copy-component' && isMenuItemId(m.format);
}
