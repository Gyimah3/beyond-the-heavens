import type { DisplayInfo, ProjectorChoice } from "@bth/protocol";

export type Placement =
  | { mode: "fullscreen"; displayId: number }
  | { mode: "window" }
  | { mode: "hidden"; reason: "off" | "disconnected" }
  | { mode: "hidden"; reason: "blocked"; displayId: number };

type DisplayChoice = Extract<ProjectorChoice, { type: "display" }>;

export function placeOutput(displays: DisplayInfo[], choice: ProjectorChoice | null): Placement {
  if (choice === null) return { mode: "hidden", reason: "off" };
  if (choice.type === "window") return { mode: "window" };
  const display = findDisplay(
    displays.filter((candidate) => !candidate.hasOperator),
    choice,
  );
  if (display) return { mode: "fullscreen", displayId: display.id };
  // The operator window sits on the projector. Covering it would leave nobody in control.
  const covered = findDisplay(displays, choice);
  return covered
    ? { mode: "hidden", reason: "blocked", displayId: covered.id }
    : { mode: "hidden", reason: "disconnected" };
}

/** The very display that was chosen, if it is plugged in. */
export function hasDisplay(
  displays: DisplayInfo[],
  choice: ProjectorChoice | null,
): DisplayInfo | undefined {
  if (choice?.type !== "display") return undefined;
  return displays.find(({ id, label }) => id === choice.id && label === choice.label);
}

/**
 * The displays that a screen may use: none that another screen has. When an equal one is away too,
 * a display with a new id could be either of them, so neither screen gets it.
 */
export function displaysFor(
  displays: DisplayInfo[],
  choice: ProjectorChoice | null,
  others: (ProjectorChoice | null)[],
): DisplayInfo[] {
  const taken = others.map((other) => hasDisplay(displays, other));
  const free = displays.filter((display) => !taken.includes(display));
  if (choice?.type !== "display" || hasDisplay(free, choice)) return free;
  const isAlike = (one: Omit<DisplayChoice, "type" | "id">) =>
    one.label === choice.label && one.width === choice.width && one.height === choice.height;
  const twinIsAway = others.some(
    (other, place) => other?.type === "display" && !taken[place] && isAlike(other),
  );
  return twinIsAway ? free.filter((display) => !isAlike(display)) : free;
}

export function canChoose(displays: DisplayInfo[], choice: ProjectorChoice): boolean {
  return placeOutput(displays, choice).mode !== "hidden";
}

/** Where the operator window should open, so that it does not sit on another screen. */
export function operatorDisplay(
  displays: DisplayInfo[],
  choices: (ProjectorChoice | null)[],
  primaryId: number,
): number {
  const taken = choices.flatMap((choice) =>
    choice?.type === "display" ? (findDisplay(displays, choice)?.id ?? []) : [],
  );
  if (!taken.includes(primaryId)) return primaryId;
  return displays.find(({ id }) => !taken.includes(id))?.id ?? primaryId;
}

/**
 * Systems can hand out new display ids after a replug or restart, so fall back to name and size.
 * With two equal matches we give up: a wrong guess could show the service on the wrong screen.
 */
function findDisplay(displays: DisplayInfo[], choice: DisplayChoice): DisplayInfo | undefined {
  const named = displays.filter((display) => display.label === choice.label);
  const sameId = named.find((display) => display.id === choice.id);
  if (sameId) return sameId;
  const alike = named.filter(
    (display) => display.width === choice.width && display.height === choice.height,
  );
  return alike.length === 1 ? alike[0] : undefined;
}
