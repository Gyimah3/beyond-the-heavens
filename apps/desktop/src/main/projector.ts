import type { DisplayInfo, ProjectorChoice } from "@bth/protocol";

export type Placement =
  | { mode: "fullscreen"; displayId: number }
  | { mode: "window" }
  | { mode: "hidden"; reason: "off" | "disconnected" };

type DisplayChoice = Extract<ProjectorChoice, { type: "display" }>;

export function placeOutput(displays: DisplayInfo[], choice: ProjectorChoice | null): Placement {
  if (choice === null) return { mode: "hidden", reason: "off" };
  if (choice.type === "window") return { mode: "window" };
  const display = findDisplay(
    displays.filter((candidate) => !candidate.hasOperator),
    choice,
  );
  return display
    ? { mode: "fullscreen", displayId: display.id }
    : { mode: "hidden", reason: "disconnected" };
}

export function canChoose(displays: DisplayInfo[], choice: ProjectorChoice): boolean {
  return placeOutput(displays, choice).mode !== "hidden";
}

/** Where the operator window should open, so that it does not sit on the projector. */
export function operatorDisplay(
  displays: DisplayInfo[],
  choice: ProjectorChoice | null,
  primaryId: number,
): number {
  const projector = choice?.type === "display" ? findDisplay(displays, choice) : undefined;
  if (projector?.id !== primaryId) return primaryId;
  return displays.find((display) => display.id !== primaryId)?.id ?? primaryId;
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
