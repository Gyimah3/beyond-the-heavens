/** The pictures of the app as data, because a page cannot read its own files. Loaded only when needed. */
const pictures: Record<string, () => Promise<{ default: string }>> = {
  aurora: () => import("./backgrounds/aurora.webp?inline"),
  candlelight: () => import("./backgrounds/candlelight.webp?inline"),
  heavens: () => import("./backgrounds/heavens.webp?inline"),
  mountains: () => import("./backgrounds/mountains.webp?inline"),
  parchment: () => import("./backgrounds/parchment.webp?inline"),
  rays: () => import("./backgrounds/rays.webp?inline"),
  river: () => import("./backgrounds/river.webp?inline"),
  sea: () => import("./backgrounds/sea.webp?inline"),
  sunrise: () => import("./backgrounds/sunrise.webp?inline"),
};

/** For ids such as scene:river. Null for the pictures that the main process keeps. */
export async function ownPicture(id: string): Promise<Blob | null> {
  const load = pictures[id.split(":")[1] ?? ""];
  if (!load || id.startsWith("lesson:")) return null;
  const { default: address } = await load();
  const letters = atob(address.slice(address.indexOf(",") + 1));
  return new Blob([Uint8Array.from(letters, (letter) => letter.charCodeAt(0))], {
    type: "image/webp",
  });
}
