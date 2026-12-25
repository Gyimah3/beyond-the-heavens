import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { veil } from "@bth/core";
import type { Look } from "@bth/core";
import { drawScene } from "./drawScene";
import { createPace } from "./pace";
import { pictureUrl } from "./pictureUrl";

/** The background is soft, so more would only cost time. */
const LARGEST_WIDTH = 1280;
/** The moment that the still pictures show, so that a scene starts to move without a jump. */
const STILL_MOMENT = 104;

interface BackdropProps {
  look: Look;
  /** Shows one moment, without movement. */
  still: boolean;
  onMissing?: (() => void) | undefined;
}

/** Everything behind the words. The colours are always there, so a lost picture leaves no hole. */
export function Backdrop({ look, still, onMissing }: BackdropProps) {
  const { picture, background, glow, dim } = look;
  return (
    <div
      className="backdrop"
      style={{ "--glow": glow ?? "transparent", backgroundColor: background } as CSSProperties}
    >
      {picture && (
        <>
          <Moving key={picture} {...{ picture, still, onMissing }} drift={look.drift && !still} />
          <div className="veil" style={{ background: veil(look.color), opacity: dim / 100 }} />
        </>
      )}
    </div>
  );
}

interface MovingProps extends Omit<BackdropProps, "look"> {
  picture: string;
  drift: boolean;
}

function Moving({ picture, still, drift, onMissing }: MovingProps) {
  const url = pictureUrl(picture);
  // Counted from the start of the window too, so the next slide goes on where this one was.
  const [started] = useState(() => -performance.now());
  const hideLost = (event: { currentTarget: HTMLElement }) => {
    event.currentTarget.hidden = true;
    onMissing?.();
  };
  if (/\.(mp4|webm)$/.test(picture)) {
    return (
      <video src={url} autoPlay={!still} loop muted playsInline preload="auto" onError={hideLost} />
    );
  }
  const isScene = picture.startsWith("scene:");
  return (
    <>
      <img
        src={url}
        alt=""
        draggable={false}
        data-drift={drift && !isScene}
        style={{ animationDelay: `${started}ms` }}
        onError={hideLost}
      />
      {isScene && !still && <Scene name={picture.slice("scene:".length)} />}
    </>
  );
}

/** Lies over the still picture of the scene, and stays hidden when this computer is too weak. */
function Scene({ name }: { name: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const pace = createPace(LARGEST_WIDTH);
    let next = 0;
    const play = (now: number) => {
      const { clientWidth, clientHeight } = canvas.parentElement!;
      if (pace.isDue(now) && clientWidth > 0) {
        const width = Math.round(Math.min(clientWidth * devicePixelRatio, pace.width));
        const height = Math.round((width * clientHeight) / clientWidth);
        if (canvas.width !== width || canvas.height !== height) {
          Object.assign(canvas, { width, height });
        }
        // Counted from the start of the window, so Preview and Live show the same moment.
        const isDrawn = width > 0 && drawScene(name, canvas, STILL_MOMENT + now / 1000);
        canvas.hidden = !isDrawn;
        if (!isDrawn) return;
      }
      next = requestAnimationFrame(play);
    };
    next = requestAnimationFrame(play);
    return () => cancelAnimationFrame(next);
  }, [name]);

  return <canvas ref={ref} hidden />;
}
