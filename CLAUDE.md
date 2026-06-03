# Claude guide — copy-component

Guidance for Claude (or any new contributor) working on this repo. Start here if you've just opened the project.

## What this is

A Chrome extension (MV3, built with [WXT](https://wxt.dev)) that extracts a DOM element along with every CSS rule that impacts it and formats the result as Markdown, HTML, JSX + Tailwind, or a Web Component. Runs in the browser, no server component.

## The two-world architecture

This is the single most important thing to internalize.

Chrome MV3 content scripts run in either the **MAIN world** (the page's JavaScript context, shared with the page's own scripts) or the **ISOLATED world** (a separate JavaScript context with access to `chrome.*` APIs but not the page's `window`).

This extension needs both:

| Concern | World | File |
| --- | --- | --- |
| Expose `window.copyComponent` to the DevTools console | MAIN | [entrypoints/console.content.ts](entrypoints/console.content.ts) |
| Receive `chrome.runtime` messages from the background (for the right-click menu) | ISOLATED | [entrypoints/menu.content.ts](entrypoints/menu.content.ts) |
| Service worker that owns the context menu | background | [entrypoints/background.ts](entrypoints/background.ts) |

**Both content scripts share the same DOM** — they're just separate JS contexts looking at the same page. So they can both run extraction logic; the only reason for the split is which APIs each needs access to.

If you're adding a feature that needs the page's JS globals (e.g., reading a framework's internal state), it goes in the MAIN-world script. If it needs `chrome.runtime` / `chrome.storage`, it goes in the ISOLATED script.

## How CSS extraction works

`extract(root)` is **async** and returns `Promise<ExtractedComponent>`. Each extracted element gets a stable generated class name (`cc-0`, `cc-1`, … — in DOM order). Then:

0. **Cross-origin stylesheet fetching** — [`src/extractor/cross-origin.ts`](src/extractor/cross-origin.ts) iterates `document.styleSheets`, and for each sheet whose `cssRules` access throws `SecurityError` (the cross-origin sign), `fetch()`es the sheet's `href`, rewrites any relative `url(...)` references to absolute (using the sheet's URL as the base), and constructs a virtual `CSSStyleSheet` via `replaceSync()`. Returns the unified `SheetEntry[]` that every downstream collector iterates. This is why `extract()` must be async.
1. **Stylesheet walking** — [`src/extractor/stylesheets.ts`](src/extractor/stylesheets.ts) walks the unified sheet list, descending into `CSSMediaRule` and `CSSSupportsRule` recursively, and for each `CSSStyleRule` checks whether its selector matches any of our elements. If it does, the selector is **rewritten** to use our generated class (e.g., `.card:hover` → `.cc-0:hover`).
2. **Selector splitting** — [`src/utils/selectors.ts`](src/utils/selectors.ts) strips pseudo-classes and pseudo-elements from a selector for matching (so `.card:hover` becomes `.card` for the `.matches()` call), then re-attaches them to the rewritten output.
3. **Inline styles** — [`src/extractor/inline.ts`](src/extractor/inline.ts) reads `element.style.cssText`. This captures both authored `style=""` attributes and styles applied by JavaScript via `el.style.x = y`.
4. **CSS variables** — [`src/extractor/variables.ts`](src/extractor/variables.ts) is special. See the pitfall below.
5. **Keyframes** — [`src/extractor/keyframes.ts`](src/extractor/keyframes.ts) collects `@keyframes` definitions referenced by `animation-name` in any of the extracted declarations.

Everything funnels into an `ExtractedComponent` ([src/extractor/types.ts](src/extractor/types.ts)) which the formatters consume.

## The CSS-variable pitfall

**Do not use `getComputedStyle(el).getPropertyValue('--foo')` to read the authored value of a custom property in Chromium.** It returns the value *with `var()` substitutions already resolved* — so `--surface: var(--brand)` comes back as `rgb(30, 144, 255)`, and you lose the reference to `--brand`, breaking transitive collection.

[`src/extractor/variables.ts`](src/extractor/variables.ts) walks `document.styleSheets` manually and reads the authored value via `rule.style.getPropertyValue('--foo')`. Only if a name isn't found that way do we fall back to `getComputedStyle` (for runtime `setProperty` calls).

If you ever "simplify" the variable collector to just use `getComputedStyle`, the e2e tests will catch it.

## Conventions

- **Strict TS, `noUncheckedIndexedAccess`.** If you're accessing array indexes or `Map.get` results, you'll get back `T | undefined` — handle it explicitly.
- **No comments explaining what code does.** Only comments when *why* is non-obvious (e.g., the `getComputedStyle` pitfall above, or why we silently catch `SecurityError` on cross-origin stylesheets).
- **Small files, single responsibility.** The `src/extractor/` directory has one file per CSS source. When you add a new source (e.g., `@container` queries), add a new file rather than growing an existing one.
- **Formatters read `ExtractedComponent` and output a string.** Formatters stay **synchronous**. Only [`src/extractor/index.ts`](src/extractor/index.ts) is async (because of the cross-origin `fetch`); the public `copyComponent()` API awaits the extraction once and shares the result across all four `toX()` calls, so chaining multiple formats doesn't refetch.
- **No side effects, no clipboard writes inside the formatter** — that's [`src/api.ts`](src/api.ts)'s job, in the `wrap()` helper.
- **Shared CSS rendering lives in [`src/formatters/css.ts`](src/formatters/css.ts).** The Markdown, HTML, and Web Component formatters all delegate to `renderCss()`. If you need to adjust rule ordering or variable emission, change it there — not in each format.
- **Use `browser.*`, not `chrome.*`, in entrypoints.** WXT auto-imports a typed, promise-based `browser` global that works on both Chrome and Firefox. `@types/chrome` isn't installed and shouldn't be re-added — anything you'd reach for on `chrome.*` exists on `browser.*` with the same shape.
- **Discriminated-union messages live in [`src/messaging.ts`](src/messaging.ts).** Background ↔ content script traffic goes through `CopyComponentMessage` and the `isCopyComponentMessage` type guard. Don't inline ad-hoc `{ type: '...' }` payloads in entrypoints.

## Context menu structure

The right-click menu is a single parent item with four children (one per format). Ids, titles, and the type guard for dispatch all live in [`src/messaging.ts`](src/messaging.ts); the background worker reads them there and creates the tree in [`entrypoints/background.ts`](entrypoints/background.ts). If you add a new format, extend `MENU_ITEMS` — the background and the menu-world content script pick it up automatically.

Chrome MV3's `contextMenus` API doesn't support per-item custom icons (only the extension's manifest icon is shown) and requires a `title` on every item. "Icon-only" menu items aren't possible; the best simplification is adding more items to the submenu rather than spreading them at top level.

## Icons and assets

Two asset directories, two very different roles:

| Directory | Shipped in the extension? | Used for |
| --- | --- | --- |
| [`public/`](public/) | **Yes** — WXT copies it verbatim into `.output/chrome-mv3/` | Files the browser loads at runtime (extension icons, any static HTML/CSS for popups). |
| [`assets/`](assets/) | No | Dev-time sources: the icon's master SVG, the README banner, anything you don't want shipped. |

**Extension icons** live in `public/icon/` as PNGs at sizes `16.png`, `32.png`, `48.png`, `128.png`. WXT auto-detects files matching these names and wires `manifest.icons` for you — no `wxt.config.ts` change needed. **Do not put SVGs in `public/icon/`**: Chrome's `manifest.icons` field rejects everything except PNG/BMP/GIF/ICO/JPEG, and SVGs silently become dead weight in the bundle.

The PNGs are generated from [`assets/icon-source.svg`](assets/icon-source.svg) via `npm run icons` (runs [`scripts/gen-icons.ts`](scripts/gen-icons.ts) — executed by Node 22 natively with `--experimental-strip-types`, rasterizing at all four sizes via the Playwright Chromium we already install for tests). Edit the source SVG, re-run the script, rebuild, done. The `update-icons` skill has the full playbook.

## Running things

```bash
npm run typecheck       # always run before committing
npm run build           # produces .output/chrome-mv3/
npm run test:e2e        # requires a prior build — Playwright loads .output/chrome-mv3/
npm run dev             # interactive dev — opens Chrome with HMR
npm run icons           # regenerate public/icon/*.png from assets/icon-source.svg
```

The e2e tests are the source of truth for behavior. They run against the **actual built extension** in a real Chromium — not jsdom, not a mock. That means if you change extraction logic, you must rebuild before re-running tests or you'll be testing the old code.

## Extension points

The codebase is designed to be extended along three axes:

1. **More CSS sources** — `@container`, `@scope`, CSSOM-nested rules, shadow DOM. Add a file to [`src/extractor/`](src/extractor/), wire it into [`src/extractor/index.ts`](src/extractor/index.ts), extend `ExtractedComponent`.
2. **More output formats** — Vue SFC, SwiftUI, a pretty HTML preview. Add a file to [`src/formatters/`](src/formatters/), export it from [`src/formatters/index.ts`](src/formatters/index.ts), add a method to [`src/api.ts`](src/api.ts), optionally add a context-menu item in [`entrypoints/background.ts`](entrypoints/background.ts) and route it in [`entrypoints/menu.content.ts`](entrypoints/menu.content.ts).
3. **Better Tailwind coverage** — extend the keyword and arbitrary-prefix maps in [`src/formatters/tailwind-map.ts`](src/formatters/tailwind-map.ts).

Each of these flows has a skill under [`.claude/skills/`](.claude/skills/) — load the relevant one when you start.

## Before reporting a task complete

1. `npm run typecheck` — must be clean
2. `npm run build` — must succeed
3. `npm run test:e2e` — all 7 tests must pass

If any of those fail, the change isn't done. Don't paper over failures with `@ts-ignore` or skipped tests.
