import { useEffect, useRef, useState } from "react";
import type { LiveCommand, LiveState, Slide } from "@bth/core";
import { en } from "@bth/ui";
import { useDuration } from "./useDuration";

/** The output may start a little later than the clock here. */
const EXTRA = 600;

interface PlayControlsProps {
  slide: Pick<Slide, "video" | "sound">;
  live: LiveState | null;
  /** The class sees this page now. */
  isLive: boolean;
  reaching: boolean;
  send: (command: LiveCommand) => void;
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${`${Math.floor(seconds % 60)}`.padStart(2, "0")}`;

/** Starts, pauses and stops the video or sound of a page. Nothing here makes a sound itself. */
export function PlayControls({ slide, live, isLive, reaching, send }: PlayControlsProps) {
  const id = (slide.video ?? slide.sound)!;
  const duration = useDuration(id);
  const [now, setNow] = useState(Date.now);
  const playing = isLive ? (live?.playing ?? null) : null;
  const since = playing?.since ?? null;
  const at = playing?.at ?? 0;
  const isCovered = live?.cover !== "none" || live.textHidden;
  const reason = !isLive
    ? en.playWhenShown
    : !reaching
      ? en.playWhenOn
      : isCovered
        ? en.playWhenOpen
        : null;

  useEffect(() => {
    if (since === null) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [since]);
  const latestSend = useRef(send);
  useEffect(() => {
    latestSend.current = send;
  });
  useEffect(() => {
    if (since === null || duration === null) return undefined;
    const rest = (duration - at) * 1000 - (Date.now() - since) + EXTRA;
    const end = setTimeout(() => latestSend.current({ type: "stop" }), Math.max(rest, 0));
    return () => clearTimeout(end);
  }, [since, at, duration]);

  const place = at + (since === null ? 0 : Math.max(now - since, 0) / 1000);
  const shownPlace = duration === null ? place : Math.min(place, duration);
  return (
    <div className="play-controls">
      <h3>{slide.video ? en.video : en.sound}</h3>
      <div>
        <button
          type="button"
          className="main"
          disabled={reason !== null}
          onClick={() => send({ type: since === null ? "play" : "pause", now: Date.now() })}
        >
          {since === null ? en.play : en.pause}
          <kbd aria-hidden="true">P</kbd>
        </button>
        <button type="button" disabled={!playing} onClick={() => send({ type: "stop" })}>
          {en.stop}
        </button>
        {duration !== null && <span>{en.timeOf(clock(shownPlace), clock(duration))}</span>}
      </div>
      {duration !== null && <progress aria-hidden="true" max={duration} value={shownPlace} />}
      {reason && <small>{reason}</small>}
    </div>
  );
}
