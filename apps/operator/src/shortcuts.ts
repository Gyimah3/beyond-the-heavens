export type ShortcutCommand = "next" | "previous" | "black" | "clear" | "logo";

const shortcuts = new Map<string, ShortcutCommand>([
  ["arrowright", "next"],
  ["arrowdown", "next"],
  [" ", "next"],
  ["pagedown", "next"],
  ["arrowleft", "previous"],
  ["arrowup", "previous"],
  ["pageup", "previous"],
  ["b", "black"],
  ["c", "clear"],
  ["l", "logo"],
]);

export function commandForKey(
  key: string,
  target: {
    isTextField: boolean;
    hasModifier: boolean;
    /** What a box of one line holds. Keys that mean nothing there still move the slides. */
    line?: string | undefined;
  },
): ShortcutCommand | null {
  if (target.hasModifier) return null;
  if (target.isTextField) {
    const isClicker = key === "PageDown" || key === "PageUp";
    const isMove = key === " " || key.startsWith("Arrow");
    if (target.line === undefined || !(isClicker || (isMove && target.line === ""))) return null;
  }
  return shortcuts.get(key.toLowerCase()) ?? null;
}

/** Shorter than any person can press twice. */
const BOUNCE = 100;

/** Some clickers send one press many times. Tells if a key comes too soon after the same key. */
export function createBounceFilter(): (key: string, time: number) => boolean {
  let last = { key: "", time: -Infinity };
  return (key, time) => {
    const isBounce = key === last.key && time - last.time < BOUNCE;
    last = { key, time };
    return isBounce;
  };
}
