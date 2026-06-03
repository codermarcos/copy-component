import { test, expect, chromium, type BrowserContext } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_PATH = path.resolve(__dirname, '../../.output/chrome-mv3');
const FIXTURE_URL = pathToFileURL(path.resolve(__dirname, 'fixture.html')).toString();
const LAYER_FIXTURE_URL = pathToFileURL(path.resolve(__dirname, 'layer-fixture.html')).toString();

let context: BrowserContext;

test.beforeAll(async () => {
  context = await chromium.launchPersistentContext('', {
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-sandbox',
    ],
  });
});

test.afterAll(async () => {
  await context?.close();
});

test('exposes window.copyComponent on the page', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);
  const hasApi = await page.evaluate(() => typeof (window as any).copyComponent === 'function');
  expect(hasApi).toBe(true);
});

test('toMarkdown includes HTML block, CSS block, pseudo-states and media queries', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const md: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toMarkdown();
  });

  expect(md).toContain('## Elements');
  expect(md).toContain('```html');
  expect(md).toContain('## Styles');
  expect(md).toContain('```css');
  expect(md).toMatch(/\.cc-0\s*\{/);
  expect(md).toContain('background-color');
  expect(md).toMatch(/:hover/);
  expect(md).toMatch(/@media[^{]*max-width/);
  expect(md).toContain('box-shadow');
  expect(md).toContain('outline');
  expect(md).toContain('@keyframes fade-in');
  expect(md).toMatch(/:root\s*\{[^}]*--brand:/);
  expect(md).toMatch(/--spacing-md:\s*16px/);
  expect(md).toMatch(/--brand-dark:/);
  expect(md).toMatch(/--surface:/);
});

test('toTailwindJSX moves CSS variables onto the root element inline style', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const jsx: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toTailwindJSX();
  });

  expect(jsx).toMatch(/"--brand":\s*"rgb\(30, 144, 255\)"/);
  expect(jsx).toMatch(/"--spacing-md":\s*"16px"/);
});

test('captures inherited font-family from ancestor and emits a Google Fonts @import', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const md: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toMarkdown();
  });

  expect(md).toMatch(/\.cc-0\s*\{[^}]*font-family/);
  expect(md).toContain('Inter');
  expect(md).toMatch(/@import url\('https:\/\/fonts\.googleapis\.com\/css2\?family=Inter[^']*'\);/);
  expect(md).toContain('@font-face');
  expect(md).toContain('LocalBrandFont');
  expect(md).toMatch(/url\("file:\/\/[^"]*\/fonts\/brand\.woff2"\)/);
});

test('toHTML produces a self-contained document with variables and media queries', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const html: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toHTML();
  });

  expect(html.startsWith('<!doctype html>')).toBe(true);
  expect(html).toContain('<style>');
  expect(html).toContain('--brand:');
  expect(html).toMatch(/@media[^{]*max-width/);
});

test('toTailwindJSX emits className with utility classes', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const jsx: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toTailwindJSX();
  });

  expect(jsx.trim().startsWith('<article')).toBe(true);
  expect(jsx).toContain('className="');
  expect(jsx).toMatch(/flex(\s|")/);
  expect(jsx).toMatch(/p-\[[^\]]+\]/);
});

test('toWebComponent defines a custom element with shadow DOM', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const code: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toWebComponent();
  });

  expect(code).toContain("class CopiedComponent extends HTMLElement");
  expect(code).toContain("attachShadow({ mode: 'open' })");
  expect(code).toContain("customElements.define('copied-component'");
  expect(code).toContain('<style>');
  expect(code).toContain('background-color');
});

test('walks into @layer blocks for rules, @font-face and inherited font-family (Next.js/Tailwind pattern)', async () => {
  const page = await context.newPage();
  await page.goto(LAYER_FIXTURE_URL);

  const md: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toMarkdown();
  });

  expect(md).toMatch(/\.cc-0\s*\{[^}]*padding:\s*16px/);
  expect(md).toMatch(/\.cc-0\s*\{[^}]*font-family[^}]*Noto Sans/);
  expect(md).toMatch(/@import url\('https:\/\/fonts\.googleapis\.com\/css2\?family=Noto\+Sans[^']*'\);/);
  expect(md).toContain('@font-face');
  expect(md).toContain('NotoSansLocal');
  expect(md).toMatch(/url\("file:\/\/[^"]*\/fonts\/noto-sans\.woff2"\)/);
});

test('each public method returns a Promise that resolves to a string', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);
  const result = await page.evaluate(async () => {
    const el = document.getElementById('target')!;
    const h = (window as any).copyComponent(el);
    return {
      allPromises: [h.toMarkdown(), h.toTailwindJSX(), h.toWebComponent(), h.toHTML()]
        .every((p) => p && typeof p.then === 'function'),
      resolvedTypes: [
        typeof (await h.toMarkdown()),
        typeof (await h.toTailwindJSX()),
        typeof (await h.toWebComponent()),
        typeof (await h.toHTML()),
      ],
    };
  });
  expect(result.allPromises).toBe(true);
  expect(result.resolvedTypes).toEqual(['string', 'string', 'string', 'string']);
});
