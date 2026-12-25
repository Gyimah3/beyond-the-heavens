import { useEffect, useState } from "react";
import { pictureUrl } from "@bth/ui";

/** How long a video or sound is, in seconds. Null until it is known, or when the file is lost. */
export function useDuration(id: string): number | null {
  const [found, setFound] = useState<{ id: string; seconds: number } | null>(null);
  useEffect(() => {
    const media = document.createElement("video");
    media.muted = true;
    media.preload = "metadata";
    const read = () => {
      if (Number.isFinite(media.duration)) setFound({ id, seconds: media.duration });
      // Recorders often leave the length out. Going to the end makes the player count it.
      else if (media.currentTime === 0) media.currentTime = 1e7;
    };
    media.addEventListener("loadedmetadata", read);
    media.addEventListener("durationchange", read);
    media.src = pictureUrl(id);
    return () => {
      media.removeEventListener("loadedmetadata", read);
      media.removeEventListener("durationchange", read);
      media.removeAttribute("src");
      media.load();
    };
  }, [id]);
  return found?.id === id ? found.seconds : null;
}
