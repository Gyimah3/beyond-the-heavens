/** Inter comes with the app. Windows and macOS have the others, and Linux uses its nearest one. */
const fonts: Record<string, string> = {
  clear: 'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  wide: 'Verdana, "DejaVu Sans", sans-serif',
};

/** Fonts of Office that are narrow, and those with small lines at the ends of their letters. */
const narrow = /^(calibri|carlito|candara|corbel|gill sans|tw cen|trebuchet|arial narrow)/i;
const serif =
  /^(cambria|constantia|garamond|times|georgia|book antiqua|palatino|century(?! gothic)|bookman|baskerville|perpetua|rockwell)/i;

/** Any other name is a font on this computer. Where it is missing, one that is like it is used. */
export function fontFamily(font: string): string {
  const own = fonts[font];
  if (own) return own;
  if (narrow.test(font)) return `"${font}", "Inter Small", ${fonts["clear"]}`;
  if (serif.test(font)) return `"${font}", "Times New Roman", ${fonts["serif"]}`;
  return `"${font}", ${fonts["clear"]}`;
}
