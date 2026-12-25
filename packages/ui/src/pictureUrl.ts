import aurora from "./backgrounds/aurora.webp?no-inline";
import candlelight from "./backgrounds/candlelight.webp?no-inline";
import heavens from "./backgrounds/heavens.webp?no-inline";
import mountains from "./backgrounds/mountains.webp?no-inline";
import parchment from "./backgrounds/parchment.webp?no-inline";
import rays from "./backgrounds/rays.webp?no-inline";
import river from "./backgrounds/river.webp?no-inline";
import sea from "./backgrounds/sea.webp?no-inline";
import sunrise from "./backgrounds/sunrise.webp?no-inline";

const ours: Record<string, string> = {
  aurora,
  candlelight,
  heavens,
  mountains,
  parchment,
  rays,
  river,
  sea,
  sunrise,
};

/** Where a page finds a picture. The main process answers for lessons and for the ones that churches added. */
export function pictureUrl(id: string): string {
  if (id.startsWith("lesson:")) return `bth-picture://own/${id}`;
  const [kind, name] = id.split(":");
  // A moving scene has a still picture too.
  return name === undefined ? `bth-picture://own/${kind}` : (ours[name] ?? "");
}
