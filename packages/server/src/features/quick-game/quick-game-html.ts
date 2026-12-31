const DESCRIPTION = 'Viisi kirjainta, minuutti aikaa! Uusi Pikakenno joka päivä.';

/** What differs in the head of Pikakenno's page, as in `packages/web/index.html` and here. */
const REPLACEMENTS: ReadonlyArray<readonly [from: string, to: string]> = [
  ['<title>Sanakenno</title>', '<title>Pikakenno</title>'],
  [
    'name="apple-mobile-web-app-title" content="Sanakenno"',
    'name="apple-mobile-web-app-title" content="Pikakenno"',
  ],
  ['property="og:title" content="Sanakenno"', 'property="og:title" content="Pikakenno"'],
  ['name="twitter:title" content="Sanakenno"', 'name="twitter:title" content="Pikakenno"'],
  ['Suomenkielinen sanapeli. Keksitkö kaikki sanat? Uusi kenno joka päivä.', DESCRIPTION],
  [
    'rel="canonical" href="https://sanakenno.fi/"',
    'rel="canonical" href="https://sanakenno.fi/pikakenno"',
  ],
  [
    'property="og:url" content="https://sanakenno.fi"',
    'property="og:url" content="https://sanakenno.fi/pikakenno"',
  ],
  ['/icons/sanakenno-512x512.png', '/icons/pikakenno-preview-1200x630.jpg'],
  ['property="og:image:width" content="512"', 'property="og:image:width" content="1200"'],
  ['property="og:image:height" content="512"', 'property="og:image:height" content="630"'],
  ['name="twitter:card" content="summary"', 'name="twitter:card" content="summary_large_image"'],
];

/** The app's page with Pikakenno's own details for search engines and link previews. */
export const toQuickGameHtml = (indexHtml: string): string =>
  REPLACEMENTS.reduce((html, [from, to]) => html.replaceAll(from, to), indexHtml);
