---
name: add-output-format
description: Add a new output format (e.g., Vue SFC, SwiftUI view, React Native stylesheet, plain CSS file) to the copy-component extension. Use when the user asks to add a new "copy as X" format, a new formatter, or a new way to export the extracted component.
---

# Adding a new output format

Every output format is a pure function `ExtractedComponent → string`. Wiring it up touches five files. Follow the order below; each step builds on the previous.

## 1. Write the formatter

Create `src/formatters/<name>.ts`. The function takes an `ExtractedComponent` and returns a string. Use the shared `renderCss()` from [`src/formatters/css.ts`](../../../src/formatters/css.ts) if you want Markdown-style rendering of the rules — it already handles `:root` variables, media queries, and keyframes.

```ts
// src/formatters/vue-sfc.ts
import type { ExtractedComponent } from '../extractor/types';
import { renderCss } from './css';

export function toVueSFC(component: ExtractedComponent): string {
  return `<template>\n${component.html}\n</template>\n\n<style>\n${renderCss(component)}\n</style>\n`;
}
```

Guidelines:
- **No side effects.** Don't touch the clipboard, don't log, don't dispatch events — return the string.
- **Delegate to `renderCss()` unless you have a reason not to.** Re-implementing CSS rendering means drifting from the other formats on variables/media/keyframes handling.
- **Use the generated classes (`cc-0`, `cc-1`, …) as-is.** They come pre-attached on `component.classMap`. Don't re-derive selectors.

## 2. Export it from the barrel

Add the export to [`src/formatters/index.ts`](../../../src/formatters/index.ts):

```ts
export { toVueSFC } from './vue-sfc';
```

## 3. Expose it on the console API

Add a method to the `CopyHandle` type and the returned object in [`src/api.ts`](../../../src/api.ts):

```ts
export type CopyHandle = {
  // …existing…
  toVueSFC(): string;
};

return {
  // …existing…
  toVueSFC: () => wrap(() => toVueSFC(component)),
};
```

The `wrap()` helper takes care of copying to the clipboard.

## 4. Add a context-menu entry (optional)

If this format should also be accessible via right-click:

**In [`entrypoints/background.ts`](../../../entrypoints/background.ts)**, add an entry to `MENU_ITEMS`:

```ts
{ id: 'copy-component-vue', title: 'Copy as Vue SFC' },
```

**In [`entrypoints/menu.content.ts`](../../../entrypoints/menu.content.ts)**, add a handler to the `FORMATTERS` map:

```ts
'copy-component-vue': (el) => toVueSFC(extract(el)),
```

(Don't forget to import `toVueSFC` at the top.)

## 5. Add an e2e test

Open [`tests/e2e/copy-component.spec.ts`](../../../tests/e2e/copy-component.spec.ts) and add a test that:
1. Loads the fixture page
2. Calls `window.copyComponent(el).toVueSFC()` via `page.evaluate`
3. Asserts the output has the shape you expect

Example:

```ts
test('toVueSFC wraps template and style blocks', async () => {
  const page = await context.newPage();
  await page.goto(FIXTURE_URL);

  const sfc: string = await page.evaluate(() => {
    const el = document.getElementById('target')!;
    return (window as any).copyComponent(el).toVueSFC();
  });

  expect(sfc).toContain('<template>');
  expect(sfc).toContain('</template>');
  expect(sfc).toMatch(/<style>[\s\S]*background-color[\s\S]*<\/style>/);
});
```

Also update the `each public method returns a string` test to include the new method name.

## 6. Verify

```bash
npm run typecheck
npm run build
npm run test:e2e
```

All three must pass. If e2e fails with a stale-build error, you forgot `npm run build` — the tests run against `.output/chrome-mv3/`, not the source.

## What NOT to do

- **Don't call `navigator.clipboard` inside the formatter.** That's `api.ts`'s job via `wrap()`.
- **Don't introduce a new extracted field** (e.g., a new `Map` on `ExtractedComponent`) just for one formatter. If you need different data, extract it locally from `component.html`, `component.styles`, or `component.classMap`.
- **Don't skip the test.** Formatters are the user-visible output; an untested format is broken by default.
