import type { ExtractedComponent } from '../extractor/types';
import { renderCss } from './css';

export function toHTML(component: ExtractedComponent): string {
  const css = renderCss(component);
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
${indent(css, 6)}
    </style>
  </head>
  <body>
${indent(component.html, 4)}
  </body>
</html>
`;
}

function indent(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block.split('\n').map((l) => (l ? pad + l : l)).join('\n');
}
