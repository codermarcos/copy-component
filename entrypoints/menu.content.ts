import { extract } from '../src/extractor';
import {
  toHTML,
  toMarkdown,
  toTailwindJSX,
  toWebComponent,
} from '../src/formatters';
import { isCopyComponentMessage, type MenuItemId } from '../src/messaging';
import { copyToClipboard } from '../src/utils/clipboard';

const FORMATTERS: Record<MenuItemId, (element: Element) => Promise<string>> = {
  'copy-component-html': async (element) => toHTML(await extract(element)),
  'copy-component-markdown': async (element) => toMarkdown(await extract(element)),
  'copy-component-tailwind': async (element) => toTailwindJSX(await extract(element)),
  'copy-component-web-component': async (element) => toWebComponent(await extract(element)),
};

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',
  main() {
    let lastRightClickTarget: Element | null = null;

    document.addEventListener(
      'contextmenu',
      (event) => {
        lastRightClickTarget =
          event.target instanceof Element ? event.target : null;
      },
      true,
    );

    browser.runtime.onMessage.addListener((message: unknown) => {
      if (!isCopyComponentMessage(message)) return;
      if (!lastRightClickTarget) return;
      const target = lastRightClickTarget;
      void (async () => {
        const output = await FORMATTERS[message.format](target);
        await copyToClipboard(output);
      })();
    });
  },
});
