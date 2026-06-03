import { extract, type ExtractedComponent } from './extractor';
import { toHTML, toMarkdown, toTailwindJSX, toWebComponent } from './formatters';
import { copyToClipboard } from './utils/clipboard';

export type CopyHandle = {
  toHTML(): Promise<string>;
  toMarkdown(): Promise<string>;
  toTailwindJSX(): Promise<string>;
  toWebComponent(): Promise<string>;
};

export function copyComponent(target: unknown): CopyHandle {
  const element = resolveElement(target);
  let componentPromise: Promise<ExtractedComponent> | null = null;
  const getComponent = () => (componentPromise ??= extract(element));

  const wrap = (format: (c: ExtractedComponent) => string) => async () => {
    const component = await getComponent();
    const output = format(component);
    await copyToClipboard(output);
    return output;
  };

  return {
    toHTML: wrap(toHTML),
    toMarkdown: wrap(toMarkdown),
    toTailwindJSX: wrap(toTailwindJSX),
    toWebComponent: wrap(toWebComponent),
  };
}

function resolveElement(target: unknown): Element {
  if (target instanceof Element) return target;
  if (typeof target === 'string') {
    const el = document.querySelector(target);
    if (!el) throw new Error(`copyComponent: no element matches selector "${target}"`);
    return el;
  }
  throw new Error('copyComponent: pass a DOM element (e.g. $0) or a CSS selector string');
}
