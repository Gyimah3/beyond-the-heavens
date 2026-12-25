const SWITCH = "--ozone-platform";

/**
 * Linux with Wayland does not let an app choose the screen for its window, so the words could
 * appear in front of the operator. Returns the arguments to start again with X11, or null.
 */
export function x11Arguments(
  platform: string,
  env: Record<string, string | undefined>,
  argv: string[],
): string[] | null {
  const hasBoth = Boolean(env["WAYLAND_DISPLAY"]) && Boolean(env["DISPLAY"]);
  if (platform !== "linux" || !hasBoth) return null;
  if (argv.some((argument) => argument.startsWith(SWITCH))) return null;
  return [...argv.slice(1), `${SWITCH}=x11`];
}
