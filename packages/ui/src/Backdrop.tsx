import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { veil } from "@bth/core";
import type { Look } from "@bth/core";
import { drawScene } from "./drawScene";
import { createPace } from "./pace";
import { pictureUrl } from "./pictureUrl";

/** The background is soft, so more would only cost time. */
const LARGEST_WIDTH = 1280;
/** A moment at which every scene looks good. */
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
  if (picture.startsWith("scene:")) {
    return <Scene name={picture.slice("scene:".length)} still={still} />;
  }
  const url = pictureUrl(picture);
  const hideLost = (event: { currentTarget: HTMLElement }) => {
    event.currentTarget.hidden = true;
    onMissing?.();
  };
  if (/\.(mp4|webm)$/.test(picture)) {
    return (
      <video src={url} autoPlay={!still} loop muted playsInline preload="auto" onError={hideLost} />
    );
  }
  return <img src={url} alt="" draggable={false} data-drift={drift} onError={hideLost} />;
}

function Scene({ name, still }: { name: string; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const pace = createPace(LARGEST_WIDTH);
    let next = 0;
    const draw = (seconds: number) => {
      const { clientWidth, clientHeight } = canvas;
      if (clientWidth === 0) return;
      const width = Math.round(Math.min(clientWidth * devicePixelRatio, pace.width));
      const height = Math.round((width * clientHeight) / clientWidth);
      if (canvas.width !== width || canvas.height !== height)
        Object.assign(canvas, { width, height });
      canvas.hidden = !drawScene(name, canvas, seconds);
    };
    if (still) {
      draw(STILL_MOMENT);
      const observer = new ResizeObserver(() => draw(STILL_MOMENT));
      observer.observe(canvas);
      return () => observer.disconnect();
    }
    const play = (now: number) => {
      // Counted from the start of the window, so Preview and Live show the same moment.
      if (pace.isDue(now)) draw(STILL_MOMENT + now / 1000);
      if (pace.width > 0) next = requestAnimationFrame(play);
    };
    next = requestAnimationFrame(play);
    return () => cancelAnimationFrame(next);
  }, [name, still]);

  return <canvas ref={ref} />;
}
