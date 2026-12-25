import type { LiveState } from "@bth/core";
import type { ProjectorStatus } from "@bth/protocol";
import { en } from "@bth/ui/en";

/** Something is live, but the projector is off. A volunteer must not believe it is showing. */
export function isUnseen(live: LiveState | null, output: ProjectorStatus["output"]): boolean {
  return output === "off" && live !== null && live.deck !== null;
}

/** Whether a line on what the church sees says that nobody does. */
export const isWarning = (status: string): boolean => status === en.nobodySees;

/** One short line on what the church sees. A missing projector matters more than anything else. */
export function liveStatus(live: LiveState | null, { output, choice }: ProjectorStatus): string {
  if (output === "disconnected") return en.projectorIsMissing;
  if (output === "blocked") return en.projectorIsBlocked;
  if (output === "off") return isUnseen(live, output) ? en.nobodySees : en.projectorIsOff;
  if (live?.cover === "black") return en.screenIsBlack;
  if (live?.cover === "logo") return en.screenIsLogo;
  if (live?.textHidden) return en.textIsHidden;
  return choice?.type === "window" ? en.windowSees : en.churchSees;
}
