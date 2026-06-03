export type StyleEntry = {
  selector: string;
  declarations: string;
  media?: string;
};

export type ExtractedComponent = {
  html: string;
  styles: StyleEntry[];
  keyframes: Map<string, string>;
  classMap: Map<Element, string>;
  cssVariables: Record<string, string>;
  googleFonts: string[];
  fontFaces: string[];
};
