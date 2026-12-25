import "./fonts/fonts.css";

/** Call before drawing. Words are measured to fill the screen, so their font must be there first. */
export async function loadFont(): Promise<void> {
  try {
    await Promise.all(["Inter", "Inter Small"].map((name) => document.fonts.load(`1em "${name}"`)));
  } catch (error) {
    // The next font in the list takes its place. The service goes on.
    console.error("Could not load the font", error);
  }
}
