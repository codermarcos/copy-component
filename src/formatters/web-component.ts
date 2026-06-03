import type { ExtractedComponent } from '../extractor/types';
import { renderCss } from './css';

export function toWebComponent(component: ExtractedComponent, tagName = 'copied-component'): string {
  const css = renderCss(component);
  return `class CopiedComponent extends HTMLElement {
  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    shadow.innerHTML = \`
<style>
${indent(css, 2)}
</style>
${indent(component.html, 2)}
\`;
  }
}

customElements.define('${tagName}', CopiedComponent);
`;
}

function indent(block: string, spaces: number): string {
  const pad = ' '.repeat(spaces);
  return block.split('\n').map((l) => (l ? pad + l : l)).join('\n');
}
