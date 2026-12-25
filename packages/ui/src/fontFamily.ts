/** Inter comes with the app. Windows and macOS have the others, and Linux uses its nearest one. */
const fonts: Record<string, string> = {
  clear: 'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  wide: 'Verdana, "DejaVu Sans", sans-serif',
};

/** Any other name is a font on this computer. Where it is missing, ours takes its place. */
export const fontFamily = (font: string) => fonts[font] ?? `"${font}", ${fonts["clear"]}`;
