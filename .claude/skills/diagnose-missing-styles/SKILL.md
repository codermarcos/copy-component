---
name: diagnose-missing-styles
description: Diagnose why a specific CSS rule, variable, or declaration isn't showing up in the copied output. Use when the user reports that the extension "missed" something — a style doesn't appear, a pseudo-state is absent, a CSS variable is unresolved, or a framework's styles are being skipped.
---

# Diagnosing missing styles

When a user says "the extension isn't capturing X", the culprit is almost always one of a small number of known causes. Work through them in order. Jumping to a fix before identifying the cause is how you break something else.

## Step 1 — reproduce with a minimal example

Don't diagnose against the user's complex page. Reduce to the smallest case that still fails. Add a style to [`tests/e2e/fixture.html`](../../../tests/e2e/fixture.html) that mirrors the pattern they described, then run:

```bash
npm run build && npm run test:e2e
```

If the reduced case doesn't reproduce, ask the user for a specific URL or a pared-down snippet of their page. The problem may be environmental (cross-origin, shadow DOM, etc.).

## Step 2 — check the usual suspects

### A. Cross-origin stylesheets

**Symptom:** styles authored in a stylesheet loaded from a CDN (different origin) are missing.

**Why:** [`src/extractor/stylesheets.ts`](../../../src/extractor/stylesheets.ts) wraps `sheet.cssRules` access in a `try/catch` because browsers throw `SecurityError` when you try to read rules from a cross-origin stylesheet without CORS. We silently skip those sheets.

**Check:** in DevTools console on the target page, run:

```js
Array.from(document.styleSheets).map(s => {
  try { return { href: s.href, ok: s.cssRules.length }; }
  catch (e) { return { href: s.href, error: e.message }; }
});
```

Any entry with an `error` field is invisible to us.

**Fix options:**
- Ask whether the stylesheet can be served with `Access-Control-Allow-Origin: *` (sometimes yes, sometimes no).
- Implement a background-script refetch: the service worker can `fetch()` the stylesheet URL as text and pass it back to the content script, which parses it with `new CSSStyleSheet().replaceSync(...)`. This isn't wired up yet.

### B. Shadow DOM

**Symptom:** styles scoped to a custom element (`<my-widget>` whose internals use shadow DOM) don't appear.

**Why:** the extractor only walks the light DOM. Styles inside a shadow root's `<style>` are isolated by design and not in `document.styleSheets`.

**Check:** is the target element or one of its ancestors a custom element with `shadowRoot` set?

```js
let e = $0;
while (e) {
  if (e.shadowRoot) console.log('shadow root on', e);
  e = e.parentElement;
}
```

**Fix:** traverse `element.shadowRoot` when present, collect its `adoptedStyleSheets` and `<style>` children. Not implemented yet.

### C. Pseudo-states on complex selectors

**Symptom:** a `:hover` rule exists but isn't captured.

**Why:** [`src/utils/selectors.ts`](../../../src/utils/selectors.ts) strips pseudo-classes from the selector for matching, then re-attaches them. For a selector like `.parent:not(.disabled) .child:hover`, the stripping logic has to do the right thing without breaking the structural `:not()`.

**Check:** pipe the selector through `splitSelector()` and see what comes out:

```ts
import { splitSelector } from '../utils/selectors';
splitSelector('.parent:not(.disabled) .child:hover');
// expect: { base: '.parent:not(.disabled) .child', pseudos: ':hover' }
```

If `:not()`'s inner content gets mangled, the fix is in the `STRUCTURAL_PSEUDOS` set or the regex.

### D. CSS variables resolved as literal values

**Symptom:** rules emit `padding: 16px` but the authored CSS was `padding: var(--spacing-md)`, and `--spacing-md` isn't in the `:root` block.

**Why:** this used to be a bug. The collector lived on `getComputedStyle().getPropertyValue('--x')`, which in Chromium eagerly resolves `var()` references. The fix in [`src/extractor/variables.ts`](../../../src/extractor/variables.ts) walks stylesheets manually to read authored values.

**Check:** the *rule output* is correct (shows `var(--spacing-md)`) but the variable isn't in `:root`. That means:
- The rule that defines `--spacing-md` didn't match any ancestor of the target element. (Maybe it's defined on `body` but `body` isn't being considered an ancestor — shouldn't happen, but verify.)
- The defining stylesheet is cross-origin (see A).
- The rule uses a selector our matcher rejects (e.g., `@scope` or complex nesting).

### E. Styles added by JavaScript after extraction

**Symptom:** styles set via `setTimeout(() => el.style.x = y, 1000)` aren't captured.

**Why:** extraction is a synchronous snapshot. If JS sets a style *after* `copyComponent()` runs, it won't be included.

**Check:** does the user call `copyComponent` before the async style is applied? Asking them to wait a beat and retry usually resolves it.

### F. Rule is in an `@scope` block

**Symptom:** a valid rule doesn't get captured.

**Why:** the walker recurses into `CSSMediaRule`, `CSSSupportsRule`, `CSSLayerBlockRule`, `CSSContainerRule`, and `CSSImportRule.styleSheet.cssRules` — but not `CSSScopeRule` (Chrome 118+). If your page uses `@scope`, its inner rules are invisible.

**Fix:** add `rule instanceof CSSScopeRule` to the recursion branch in each walker ([`src/extractor/stylesheets.ts`](../../../src/extractor/stylesheets.ts), [`src/extractor/font-face.ts`](../../../src/extractor/font-face.ts), [`src/extractor/variables.ts`](../../../src/extractor/variables.ts)). `@scope` flattens into the parent for our purposes — we drop the `from`/`to` selectors.

## Step 3 — confirm the fix with a regression test

Before closing out, add a fixture style and an assertion that covers the reported case. The e2e suite is the only defense against this problem silently regressing — memory of a one-time bug isn't enough.

## What NOT to do

- **Don't diagnose by reading the output alone.** The output only shows you what was captured. You need to run the selector matching / stylesheet walking in a debugger or with `console.log` to see what was *considered and rejected*.
- **Don't "just add" computed styles as a safety net.** Dumping `getComputedStyle(el)` captures everything, including hundreds of inherited defaults. It looks like a fix; it actually turns the output into unusable noise.
- **Don't special-case the user's specific page.** If their Tailwind stylesheet isn't being captured, the root cause is a general one (cross-origin, `@layer`, shadow DOM) that affects other users too. Fix it once, properly.
