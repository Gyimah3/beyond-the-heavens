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
  target: { isTextField: boolean; hasModifier: boolean },
): ShortcutCommand | null {
  if (target.isTextField || target.hasModifier) return null;
  return shortcuts.get(key.toLowerCase()) ?? null;
}
