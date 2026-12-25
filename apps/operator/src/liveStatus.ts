import type { LiveState } from "@bth/core";
import type { ProjectorStatus } from "@bth/protocol";
import { en } from "@bth/ui/en";

/** One short line on what the church sees. A missing projector matters more than anything else. */
export function liveStatus(live: LiveState | null, { output, choice }: ProjectorStatus): string {
  if (output === "disconnected") return en.projectorIsMissing;
  if (output === "blocked") return en.projectorIsBlocked;
  if (output === "off") return en.projectorIsOff;
  if (live?.cover === "black") return en.screenIsBlack;
  if (live?.cover === "logo") return en.screenIsLogo;
  if (live?.textHidden) return en.textIsHidden;
  return choice?.type === "window" ? en.windowSees : en.churchSees;
}
