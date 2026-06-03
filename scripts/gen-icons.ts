import { chromium, type Browser } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = path.resolve(__dirname, '../assets/icon-source.svg');
const OUT_DIR = path.resolve(__dirname, '../public/icon');
const SIZES: readonly number[] = [16, 32, 48, 128];

const svg = readFileSync(SOURCE, 'utf8');
const browser: Browser = await chromium.launch();

for (const size of SIZES) {
  const context = await browser.newContext({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.setContent(
    `<!doctype html>
    <style>
      html, body { margin: 0; padding: 0; background: transparent; }
      svg { width: ${size}px; height: ${size}px; display: block; }
    </style>
    ${svg}`,
  );
  const buffer = await page.screenshot({ omitBackground: true, type: 'png' });
  const outPath = path.join(OUT_DIR, `${size}.png`);
  writeFileSync(outPath, buffer);
  console.log(`wrote ${outPath} (${buffer.length} bytes)`);
  await context.close();
}

await browser.close();
