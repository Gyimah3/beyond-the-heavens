import mountains from "./backgrounds/mountains.webp?no-inline";
import parchment from "./backgrounds/parchment.webp?no-inline";
import sunrise from "./backgrounds/sunrise.webp?no-inline";

const starters: Record<string, string> = { mountains, parchment, sunrise };

/** Where a page finds a picture. The main process answers the ones that churches added. */
export function pictureUrl(id: string): string {
  return id.startsWith("starter:")
    ? (starters[id.slice("starter:".length)] ?? "")
    : `bth-picture://own/${id}`;
}
