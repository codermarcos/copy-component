import type { ExtractedComponent } from '../extractor/types';
import { renderCss } from './css';

export function toMarkdown(component: ExtractedComponent): string {
  return `## Elements\n\n\`\`\`html\n${component.html}\n\`\`\`\n\n## Styles\n\n\`\`\`css\n${renderCss(component)}\n\`\`\`\n`;
}
