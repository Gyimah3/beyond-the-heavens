import "./fonts/fonts.css";

/** Call before drawing. Words are measured to fill the screen, so their font must be there first. */
export async function loadFont(): Promise<void> {
  try {
    await document.fonts.load("1em Inter");
  } catch (error) {
    // The next font in the list takes its place. The service goes on.
    console.error("Could not load the font", error);
  }
}
