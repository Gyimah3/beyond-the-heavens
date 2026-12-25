interface FontWindow {
  queryLocalFonts?: () => Promise<{ family: string }[]>;
}

/** The names of the fonts on this computer. Empty when it does not tell. */
export async function localFonts(): Promise<string[]> {
  try {
    const fonts = (await (window as FontWindow).queryLocalFonts?.()) ?? [];
    // Names that start with a dot belong to the system and do not work by name.
    const names = fonts
      .map(({ family }) => family)
      .filter((name) => /^[^."'\\;{}<>][^"'\\;{}<>]*$/.test(name));
    return [...new Set(names)].toSorted((a, b) => a.localeCompare(b));
  } catch (error) {
    console.error("Could not list the fonts on this computer", error);
    return [];
  }
}
