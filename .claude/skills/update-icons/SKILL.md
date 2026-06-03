---
name: update-icons
description: Update the extension's toolbar/Chrome-Web-Store icon set or the README logo. Use when the user wants to change the logo, replace the extension icon, regenerate icons after editing the source SVG, or when Chrome is showing a blank/default icon in the toolbar.
---

# Updating extension icons

The icons are PNGs at sizes `16`, `32`, `48`, `128`, rasterized from a single square SVG master. WXT auto-detects them from `public/icon/` — there's no manifest wiring to touch. The only things that change in practice are the *source SVG* and (after you regenerate) the *PNG outputs*.

## Ground rules

- **Source of truth is [`assets/icon-source.svg`](../../../assets/icon-source.svg).** Edit that file, never the generated PNGs directly (they'll get overwritten on the next `npm run icons`).
- **Source must be square** — the PNGs are rendered at `N × N` for each `N` in `{16, 32, 48, 128}`. A non-square viewBox will be distorted.
- **Design for 16×16 first.** At that size, fine detail disappears. If your SVG has thin strokes, inner padding smaller than ~8% of the viewBox, or text, it'll look blurry or illegible in the browser toolbar.
- **Solid backgrounds read better than transparent** in the toolbar. The current design uses a rounded-square colored background with a white glyph — that's deliberate.
- **Never drop SVGs into `public/icon/`**. Chrome's `manifest.icons` field rejects SVG. Files there will silently bloat the shipped bundle with no effect.

## The two-file model

| File | Purpose | Committed? | Shipped? |
| --- | --- | --- | --- |
| [`assets/icon-source.svg`](../../../assets/icon-source.svg) | Square master SVG; the thing you actually edit. Also referenced by the README. | Yes | No |
| `public/icon/{16,32,48,128}.png` | Build outputs consumed by WXT → `manifest.icons` | Yes (so fresh clones build immediately) | Yes |

One SVG, used for both the extension icon and the README image. If you ever need a wider branded banner for marketing material, keep it as a separate asset — **don't** replace `icon-source.svg` with something non-square, or the generated PNGs will be distorted.

## Updating the extension icon

1. **Edit [`assets/icon-source.svg`](../../../assets/icon-source.svg).** Keep the `viewBox` square (`0 0 N N`). Use solid colors — `currentColor` won't work in a rasterized PNG since there's no inheriting context.
2. **Regenerate the PNGs:**
   ```bash
   npm run icons
   ```
   This runs [`scripts/gen-icons.ts`](../../../scripts/gen-icons.ts) — Node 22 executes it natively via `--experimental-strip-types` (no `tsx`/`ts-node` needed) and uses Playwright's Chromium (already installed for tests) to screenshot the SVG at each target size. Expected output is four files written to `public/icon/`, printed with byte counts.
3. **Rebuild the extension:**
   ```bash
   npm run build
   ```
   Verify the built manifest wires all four sizes:
   ```bash
   cat .output/chrome-mv3/manifest.json | grep -o '"icons":{[^}]*}'
   # → "icons":{"16":"icon/16.png","32":"icon/32.png","48":"icon/48.png","128":"icon/128.png"}
   ```
4. **Reload the extension** in `chrome://extensions` (dev-mode unpacked) to see the new icon in the toolbar. If the icon doesn't update, it's cached — fully remove + re-add the unpacked folder, or restart Chrome.
5. **Spot-check the 16×16 PNG.** Open `public/icon/16.png` directly. If it's too noisy to read at that size, go back to step 1 and simplify the glyph.

## Updating the README image

The README references the same [`assets/icon-source.svg`](../../../assets/icon-source.svg) directly (`![Copy Component](assets/icon-source.svg)`). When you edit the source SVG and run `npm run icons`, the README picks up the new version on next view automatically — no extra step. GitHub renders SVGs inline.

## Why Playwright instead of sharp?

When this was set up, we specifically avoided adding `sharp` as a devDependency since Playwright was already installed for the e2e tests and can rasterize SVGs perfectly well via `page.screenshot()`. Keep it that way — adding `sharp` just to render four icons brings in a native-binding package (~30MB installed) for no benefit.

## What NOT to do

- **Don't commit edits to `public/icon/*.png` without updating the source SVG.** The next `npm run icons` will clobber your change, and reviewers will be confused about which is authoritative.
- **Don't reach for `sharp`, `svg2png`, or `inkscape`.** Playwright is already paid for. Adding another rasterizer is pure overhead.
- **Don't add icons at non-standard sizes** (e.g., `64.png`, `256.png`). WXT's auto-detection only picks up the Chrome-standard set; extras won't end up in the manifest and will just inflate the bundle.
- **Don't set `manifest.icons` manually in [`wxt.config.ts`](../../../wxt.config.ts).** WXT handles it from the filenames in `public/icon/`. A hand-written `icons` block overrides the auto-detection and drifts from the files on disk the first time someone renames one.
- **Don't put the README banner into `public/`.** It ships with the extension for no reason — `assets/` keeps the bundle lean.
