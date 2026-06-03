import type { ExtractedComponent } from './types';
import { assignClassNames } from '../utils/class-names';
import { serializeHtml } from './dom';
import { collectRules } from './stylesheets';
import { collectInlineStyles } from './inline';
import { collectCssVariables } from './variables';
import { collectFonts } from './fonts';
import { enumerateStylesheets } from './cross-origin';

export async function extract(root: Element): Promise<ExtractedComponent> {
  const classMap = assignClassNames(root);
  const elements = Array.from(classMap.keys());
  const sheets = await enumerateStylesheets();

  const { entries: ruleEntries, keyframes } = collectRules(elements, classMap, sheets);
  const inlineEntries = collectInlineStyles(elements, classMap);
  const styles = [...ruleEntries, ...inlineEntries];

  const rootClass = classMap.get(root);
  const { inheritedEntry, googleFonts, fontFaces } = rootClass
    ? collectFonts(root, rootClass, styles, sheets)
    : { inheritedEntry: null, googleFonts: [], fontFaces: [] };
  if (inheritedEntry) styles.push(inheritedEntry);

  return {
    html: serializeHtml(root, classMap),
    styles,
    keyframes,
    classMap,
    cssVariables: collectCssVariables(styles, root, sheets),
    googleFonts,
    fontFaces,
  };
}

export type { ExtractedComponent } from './types';
