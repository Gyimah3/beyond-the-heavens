import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { LiveState } from "@bth/core";
import { pictureUrl } from "./pictureUrl";

/** A small difference is not worth a jump in the sound. */
const MOST_BEHIND = 0.7;

export const Playback = createContext<{ playing: LiveState["playing"]; loud: boolean }>({
  playing: null,
  loud: false,
});

/** Whether this is what is shown, not what is just melting away. */
export const OnTop = createContext(true);

interface PlayerProps {
  kind: "video" | "audio";
  id: string;
  onMissing?: (() => void) | undefined;
}

/** Plays only what the teacher started, and is silent everywhere but on the output. */
export function Player({ kind, id, onMissing }: PlayerProps) {
  const { playing, loud } = useContext(Playback);
  const isOnTop = useContext(OnTop);
  const [isLost, setIsLost] = useState(false);
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);

  useEffect(() => {
    const media = ref.current;
    if (!media) return undefined;
    media.muted = !loud;
    if (!playing || !isOnTop) {
      media.pause();
      if (isOnTop) media.currentTime = 0;
      return undefined;
    }
    const { at, since } = playing;
    const place = since === null ? at : at + (Date.now() - since) / 1000;
    if (Math.abs(media.currentTime - place) > MOST_BEHIND) media.currentTime = place;
    if (since === null) media.pause();
    // It fails when it is stopped before it began, or when the file is lost.
    else media.play().catch(() => undefined);
    // An element that is taken away could still be heard for a moment.
    return () => media.pause();
  }, [playing, loud, isOnTop]);

  if (isLost) return null;
  const props = {
    ref,
    src: pictureUrl(id),
    preload: "auto",
    onError: () => {
      setIsLost(true);
      onMissing?.();
    },
  };
  // eslint-disable-next-line jsx-a11y/media-has-caption -- files of a church come without them
  if (kind === "audio") return <audio {...props} />;
  return <video className="screen-image" muted playsInline {...props} />;
}
