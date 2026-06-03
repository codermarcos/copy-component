---
name: extend-tailwind-map
description: Extend the CSS-property-to-Tailwind-utility mapping. Use when the user says the Tailwind JSX output is emitting too much inline `style={{}}`, a specific property isn't being converted to a real utility class, or when you want to add support for more Tailwind utilities (e.g., gap, grid-cols, transform, transitions).
---

# Extending the Tailwind mapping

The Tailwind JSX formatter is only as good as the mapping in [`src/formatters/tailwind-map.ts`](../../../src/formatters/tailwind-map.ts). Anything not in that map falls back to `style={{}}`. This skill is how to teach it new tricks.

## How the map is structured

Two tables:

- **`KEYWORD`** — for properties where the value is a discrete keyword mapped to a Tailwind class. Example: `display: flex` → `flex`, `display: none` → `hidden`.
- **`ARBITRARY_PREFIX`** — for properties where any value becomes `prefix-[value]`. Example: `width: 120px` → `w-[120px]`, `background-color: #fff` → `bg-[#fff]`.

A CSS property can only be in **one** table — keyword OR arbitrary, not both (the last `mappers[prop] = ...` assignment wins).

## Adding a keyword mapping

For properties with a small fixed vocabulary:

```ts
// inside KEYWORD
'text-transform': {
  uppercase: 'uppercase',
  lowercase: 'lowercase',
  capitalize: 'capitalize',
  none: 'normal-case',
},
'white-space': {
  normal: 'whitespace-normal',
  nowrap: 'whitespace-nowrap',
  pre: 'whitespace-pre',
  'pre-wrap': 'whitespace-pre-wrap',
  'pre-line': 'whitespace-pre-line',
},
```

The key is the exact value string we'll see in the extracted CSS (`getComputedStyle` normalizes to these forms). Anything not in the table falls through to `style={{}}`.

## Adding an arbitrary-value mapping

For properties where Tailwind has a prefix and any value works:

```ts
// inside ARBITRARY_PREFIX
'grid-template-columns': 'grid-cols',
'grid-template-rows': 'grid-rows',
'grid-column': 'col-span',
'transition-duration': 'duration',
'transition-property': 'transition',
'transform': 'transform',
'box-shadow': 'shadow',
```

Values get wrapped: a 2px border becomes `border-[2px]`, a CSS variable reference stays as `bg-[var(--surface)]`. Whitespace in the value is converted to underscores (Tailwind's JIT requirement).

## Which table should I use?

Rule of thumb:

- **Keyword table** if Tailwind has named utilities for all the common values (`display`, `position`, `text-align`).
- **Arbitrary table** if the value space is effectively unbounded (`width`, `padding`, `color`, `box-shadow`).

If a property has *some* named utilities and *some* values that need arbitrary syntax (e.g., `font-weight: 400` → `font-normal` vs. `font-weight: 450` → `font-[450]`), prefer the keyword table and let unmapped values fall through to `style={{}}`. It's not perfect but it keeps the class list readable.

## Don't try to be Tailwind-complete

This is a pragmatic mapper. It's not — and shouldn't become — a full CSS-to-Tailwind compiler. If you find yourself reaching for a real parser, a lookup table for every named shade of every color, or logic to combine `padding-top/right/bottom/left` into a single `p-x`, stop. Those live in dedicated libraries like `css-to-tailwindcss`.

## Verify

Add a fixture style that uses your new property, then extend [`tests/e2e/copy-component.spec.ts`](../../../tests/e2e/copy-component.spec.ts):

```ts
// In fixture.html, add something like:
//   .card { text-transform: uppercase; }
expect(jsx).toMatch(/className="[^"]*\buppercase\b/);
```

Rebuild and test:

```bash
npm run build
npm run test:e2e
```

## What NOT to do

- **Don't add a property to both tables.** The second `mappers[prop] = ...` silently overwrites the first, which is a surprise every time.
- **Don't hard-code the Tailwind default scale** (e.g., `p-4` for `padding: 1rem`). Different projects use different `theme` configs. Arbitrary values (`p-[1rem]`) work everywhere.
- **Don't forget `!important` handling** — values arrive as `"16px !important"`. The formatter already strips the trailing `!important` before calling `cssPropertyToTailwind`, but if you add preprocessing, preserve that behavior.
