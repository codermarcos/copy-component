# Copy Component

![Copy Component](assets/icon-source.svg)

> A Chrome extension that copies any DOM element — with every CSS rule that impacts it — into a format you can actually paste somewhere useful.

Select an element, hit "copy", and get back a self-contained snippet with all the styles that affect it: global CSS, media queries, pseudo-states (`:hover`, `:focus`, `::before`), inline styles, styles applied by JavaScript, CSS custom properties (resolved transitively), and `@keyframes` referenced by animations. Output it as Markdown, an HTML document, a JSX + Tailwind component, or a Web Component.

## Why

Copying a "component" from a live page is deceptively hard. `element.outerHTML` gets you the markup, but none of the styles — those live in stylesheets scattered across the page, resolved through the cascade, possibly varying by media query or interaction state. Existing tools either:

- Dump **computed styles**, producing hundreds of lines of UA-default noise per element.
- Grab **inline styles only**, missing everything in `<style>` tags and external stylesheets.
- Work from a **DevTools screenshot**, which is pretty but not source.

This extension walks `document.styleSheets` to find the authored rules that match your element (and its descendants), rewrites the selectors to target a small set of generated classes, and emits a clean, paste-ready snippet.

## Features

| Feature | Handled by |
|---|---|
| Authored CSS from `<style>` tags and linked stylesheets | [`src/extractor/stylesheets.ts`](src/extractor/stylesheets.ts) |
| `@media` queries | Preserved with original condition text |
| `@supports` queries | Transparently flattened into matching rules |
| Pseudo-classes (`:hover`, `:focus`, `:checked`, …) | [`src/utils/selectors.ts`](src/utils/selectors.ts) — stripped for matching, restored in output |
| Pseudo-elements (`::before`, `::after`) | Same mechanism |
| Inline `style=""` attributes | [`src/extractor/inline.ts`](src/extractor/inline.ts) |
| Styles applied by JavaScript (`el.style.x = y`) | Same — they land on the `style` attribute |
| CSS-in-JS (emotion, styled-components) | Already in `document.styleSheets` as injected `<style>` tags |
| CSS custom properties (variables) | [`src/extractor/variables.ts`](src/extractor/variables.ts) — seeded from `var(...)` references, walked transitively |
| `@keyframes` referenced by `animation-name` | [`src/extractor/keyframes.ts`](src/extractor/keyframes.ts) |

### Four output formats

- **Markdown** — `## Elements` + `## Styles` blocks, perfect for chat threads and docs.
- **HTML** — a complete `<!doctype html>` page, ready to save and open.
- **JSX + Tailwind** — utility classes where possible (`flex`, `font-bold`, `p-[16px]`), arbitrary-value syntax (`bg-[var(--surface)]`) for the rest, and an inline `style={{}}` for anything else.
- **Web Component** — a `customElements.define('copied-component', …)` snippet with shadow-DOM encapsulation.

## Install & run

Requires **Node 22+**.

```bash
npm install
npm run dev          # launches Chrome with the extension auto-loaded
```

For a production build (zippable for the Chrome Web Store):

```bash
npm run build
npm run zip
```

## Usage

### From the DevTools console

Select an element in the Elements panel so it becomes `$0`, then run:

```js
await copyComponent($0).toMarkdown()       // resolves to string, also copied to clipboard
await copyComponent($0).toTailwindJSX()
await copyComponent($0).toWebComponent()
await copyComponent($0).toHTML()

await copyComponent('#my-element').toMarkdown()   // CSS selector string also accepted
```

Each method returns a `Promise<string>` that resolves once the extraction — including fetching any cross-origin stylesheets for `@font-face` rules — is done. DevTools auto-awaits top-level Promises, so `copyComponent($0).toMarkdown()` without `await` still prints the resolved string; you only need `await` for programmatic use.

### From the right-click menu

Right-click any element on the page, open the **Copy Component** submenu, and pick a format:

- **HTML**
- **Markdown**
- **JSX + Tailwind**
- **Web Component**

The four formats live under a single parent entry so they don't crowd the top level of the context menu.

## Example output

Given this HTML on the page:

```html
<style>
  :root { --brand: rgb(30,144,255); --radius: 8px; }
  .card { display: flex; padding: 16px; background: var(--brand); border-radius: var(--radius); }
  .card:hover { background: rgb(0,100,200); }
  @media (max-width: 600px) { .card { padding: 8px; } }
</style>
<article class="card" style="box-shadow: 0 2px 8px rgba(0,0,0,0.2)">
  <h2>Hello</h2>
</article>
```

`copyComponent($0).toMarkdown()` produces:

````markdown
## Elements

```html
<article class="cc-0">
  <h2 class="cc-1">Hello</h2>
</article>
```

## Styles

```css
:root {
  --brand: rgb(30, 144, 255);
  --radius: 8px;
}

.cc-0 {
  display: flex;
  padding: 16px;
  background: var(--brand);
  border-radius: var(--radius);
  box-shadow: 0 2px 8px rgba(0,0,0,0.2);
}

.cc-0:hover {
  background: rgb(0, 100, 200);
}

@media (max-width: 600px) {
  .cc-0 {
    padding: 8px;
  }
}
```
````

## Project layout

```
copy-component/
├── entrypoints/
│   ├── background.ts          Context menu + tab messaging
│   ├── console.content.ts     MAIN-world script — exposes window.copyComponent
│   └── menu.content.ts        ISOLATED-world script — handles right-click flow
├── src/
│   ├── api.ts                 Public copyComponent() façade
│   ├── messaging.ts           Menu item ids, message types, type guards
│   ├── extractor/             DOM traversal, stylesheet walking, variable resolution
│   ├── formatters/            Markdown, HTML, Tailwind JSX, Web Component renderers
│   └── utils/                 Class-name generation, selector splitting, clipboard
├── public/icon/               Generated PNGs shipped as manifest.icons (16/32/48/128)
├── assets/icon-source.svg     Master SVG — rasterized into public/icon/, also referenced by the README (not shipped)
├── scripts/gen-icons.ts       Rasterizes assets/icon-source.svg → public/icon/*.png
└── tests/e2e/                 Playwright tests against a real Chromium + the built extension
```

See [CLAUDE.md](CLAUDE.md) for a deeper dive on conventions and extension points.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Launch Chromium with the extension loaded, HMR enabled |
| `npm run dev:firefox` | Same, for Firefox |
| `npm run build` | Production build of `.output/chrome-mv3/` |
| `npm run build:firefox` | Production build for Firefox |
| `npm run zip` | Bundle the built extension into a zip for store submission |
| `npm run typecheck` | Strict TypeScript check without emitting |
| `npm run icons` | Rasterize [`assets/icon-source.svg`](assets/icon-source.svg) into `public/icon/{16,32,48,128}.png` |
| `npm run test:e2e` | Run the Playwright suite against the built extension |
| `npm run test:e2e:headed` | Same, but with a visible browser window |

## Known limitations

- **Cross-origin stylesheets without CORS headers.** When `sheet.cssRules` throws `SecurityError`, we `fetch()` the stylesheet URL ourselves and parse it as a constructed `CSSStyleSheet`. That works for any origin that returns `Access-Control-Allow-Origin` (most font CDNs do — Google Fonts, Adobe Fonts/Typekit, Bunny Fonts, etc.). Origins that don't send CORS headers are still skipped silently, but the right-click menu path (which runs in the ISOLATED content-script world with the extension's `host_permissions`) bypasses CORS and captures them anyway.
- **Shadow DOM** descendants of the target element aren't traversed yet — only the light DOM is extracted.
- **Selector rewriting is pragmatic, not formally equivalent.** A rule like `.parent > .child` gets rewritten to `.cc-N` targeting whichever of our elements matched — the combinator is dropped. Specificity may not match the source.
- **Tailwind mapping is conservative.** Common properties map to real utilities; everything else either uses arbitrary-value syntax or falls back to `style={{}}`. See [`src/formatters/tailwind-map.ts`](src/formatters/tailwind-map.ts) to extend.

## License

MIT
