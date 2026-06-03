const GOOGLE_FONTS = [
  'ABeeZee', 'Abel', 'Abril Fatface', 'Alegreya', 'Alegreya Sans', 'Alfa Slab One',
  'Allura', 'Amatic SC', 'Amiri', 'Anonymous Pro', 'Anton', 'Archivo', 'Archivo Black',
  'Arimo', 'Arvo', 'Asap', 'Assistant', 'Bai Jamjuree', 'Barlow', 'Bebas Neue',
  'Be Vietnam Pro', 'Bitter', 'Bowlby One SC', 'Bricolage Grotesque', 'Cabin',
  'Cairo', 'Cardo', 'Catamaran', 'Caveat', 'Chakra Petch', 'Changa', 'Chivo',
  'Cinzel', 'Comfortaa', 'Cormorant', 'Cormorant Garamond', 'Courier Prime',
  'Crimson Pro', 'Crimson Text', 'Dancing Script', 'DM Mono', 'DM Sans',
  'DM Serif Display', 'DM Serif Text', 'Dosis', 'EB Garamond', 'Encode Sans',
  'Exo', 'Exo 2', 'Figtree', 'Fira Code', 'Fira Mono', 'Fira Sans', 'Fjalla One',
  'Fraunces', 'Fredoka', 'Geist', 'Geist Mono', 'Great Vibes', 'Heebo',
  'Hind', 'Hind Siliguri', 'Homemade Apple', 'IBM Plex Mono', 'IBM Plex Sans',
  'IBM Plex Serif', 'Inconsolata', 'Indie Flower', 'Inter', 'Inter Tight',
  'JetBrains Mono', 'Josefin Sans', 'Kanit', 'Karla', 'Lato', 'Libre Baskerville',
  'Libre Caslon Text', 'Libre Franklin', 'Lobster', 'Lora', 'Manrope',
  'Markazi Text', 'Maven Pro', 'Merriweather', 'Montserrat', 'Mukta', 'Mulish',
  'M PLUS Rounded 1c', 'Noto Sans', 'Noto Sans JP', 'Noto Sans KR', 'Noto Sans SC',
  'Noto Sans TC', 'Noto Serif', 'Noto Serif JP', 'Nunito', 'Nunito Sans',
  'Onest', 'Open Sans', 'Oswald', 'Outfit', 'Overpass', 'Pacifico',
  'Permanent Marker', 'Playfair Display', 'Plus Jakarta Sans', 'Poppins',
  'Prompt', 'PT Sans', 'PT Serif', 'Public Sans', 'Questrial', 'Quicksand',
  'Raleway', 'Red Hat Display', 'Red Hat Text', 'Reem Kufi', 'Righteous',
  'Roboto', 'Roboto Condensed', 'Roboto Mono', 'Roboto Slab', 'Rubik',
  'Sacramento', 'Sansita', 'Sarabun', 'Satisfy', 'Shadows Into Light',
  'Sora', 'Source Code Pro', 'Source Sans 3', 'Source Sans Pro', 'Source Serif 4',
  'Source Serif Pro', 'Space Grotesk', 'Space Mono', 'Syne', 'Tajawal', 'Teko',
  'Titillium Web', 'Ubuntu', 'Ubuntu Mono', 'Urbanist', 'Vollkorn',
  'Work Sans', 'Yanone Kaffeesatz', 'Yellowtail',
] as const;

const CANONICAL_BY_NORMALIZED = new Map<string, string>(
  GOOGLE_FONTS.map((name) => [name.toLowerCase(), name]),
);

export function normalizeFontName(raw: string): string {
  return raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
}

export function getCanonicalGoogleFont(name: string): string | null {
  return CANONICAL_BY_NORMALIZED.get(normalizeFontName(name)) ?? null;
}

export function buildGoogleFontsUrl(names: string[]): string {
  if (names.length === 0) return '';
  const params = names
    .map((n) => `family=${encodeURIComponent(n).replace(/%20/g, '+')}:wght@400;500;600;700`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${params}&display=swap`;
}
