import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { isPoint, veil, withoutPoint } from "@bth/core";
import type { LiveState, Look, Slide } from "@bth/core";
import { Backdrop } from "./Backdrop";
import { en } from "./en";
import { largestFittingSize } from "./fitText";
import { Mark } from "./Mark";
import { pictureUrl } from "./pictureUrl";
import { OnTop, Player, Playback } from "./Player";
import { QuizScreen } from "./QuizScreen";
import "./screen.css";

const SMALLEST_TEXT = 1;
/** Largest text at the usual size, as a share of the screen's height. */
const LARGEST_TEXT = 0.14;
/** Lines stay whole when their letters can be at least this share of the size with breaks. */
const KEEP_LINES_FROM = 0.7;

/** Inter comes with the app. Windows and macOS have the others, and Linux uses its nearest one. */
const fonts: Record<string, string> = {
  clear: 'Inter, "Avenir Next", "Segoe UI", system-ui, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  wide: 'Verdana, "DejaVu Sans", sans-serif',
};

/** Any other name is a font on this computer. Where it is missing, ours takes its place. */
export const fontFamily = (font: string) => fonts[font] ?? `"${font}", ${fonts["clear"]}`;

interface ScreenProps {
  slide: Slide | null;
  cover?: LiveState["cover"];
  textHidden?: boolean;
  /** The church's own logo. */
  logo?: string | null;
  /** Shows one moment: no movement, and changes happen at once. */
  still?: boolean;
  /** Changes happen at once, but the background moves. */
  noFade?: boolean;
  onMissing?: () => void;
  /** Where the video or sound of the slide is. */
  playing?: LiveState["playing"];
  /** Only the output is, so nothing is heard twice. */
  loud?: boolean;
}

/** What the congregation sees. The operator's Preview and Live boxes use it too. */
export function Screen(props: ScreenProps) {
  const { slide, cover = "none", textHidden = false, logo = null, still = false } = props;
  const { playing = null, loud = false } = props;
  const playback = useMemo(() => ({ playing, loud }), [playing, loud]);
  return (
    <Playback value={playback}>
      <div className="screen">
        {cover === "logo" && (
          <div className="screen-logo">
            {logo ? (
              <img src={pictureUrl(logo)} alt="" data-own draggable={false} />
            ) : (
              <>
                <Mark />
                <span>{en.suiteName}</span>
              </>
            )}
          </div>
        )}
        {cover === "none" && slide && (
          <div className="screen-slide" data-testid="slide">
            <Layers
              // The colours under a picture do not matter, so the picture alone decides.
              name={slide.look.picture ?? slide.look.background + slide.look.glow}
              fade={slide.look.fade && !still && !props.noFade}
            >
              <Backdrop look={slide.look} still={still} onMissing={props.onMissing} />
            </Layers>
            <Layers
              name={JSON.stringify([
                textHidden,
                slide.text,
                slide.footer,
                slide.reference,
                slide.look,
                slide.layout,
                slide.heading,
                slide.image,
                slide.video,
                // The rest of a quiz changes in its place, without a fade.
                slide.board?.number,
              ])}
              fade={slide.look.fade && !still && !props.noFade}
            >
              {!textHidden &&
                (slide.board ? (
                  <QuizScreen board={slide.board} still={still} onMissing={props.onMissing} />
                ) : slide.layout ? (
                  <Message slide={slide} still={still} onMissing={props.onMissing} />
                ) : (
                  <Words slide={slide} />
                ))}
            </Layers>
          </div>
        )}
        {cover === "none" && !textHidden && loud && slide?.sound && (
          <Player key={slide.id} kind="audio" id={slide.sound} />
        )}
      </div>
    </Playback>
  );
}

interface Layer {
  id: number;
  name: string;
  content: ReactNode;
}

/** When the name changes, the old content melts into the new one. */
function Layers({ name, fade, children }: { name: string; fade: boolean; children: ReactNode }) {
  const [layers, setLayers] = useState<Layer[]>([{ id: 0, name, content: children }]);
  const top = layers.at(-1)!;
  if (top.name !== name) {
    const next = { id: top.id + 1, name, content: children };
    // Only one old layer stays, so quick changes do not pile up.
    setLayers(fade ? [top, next] : [next]);
  } else if (top.content !== children) {
    setLayers([...layers.slice(0, -1), { ...top, content: children }]);
  }
  return layers.map(({ id, content }, index) => {
    const isTop = index === layers.length - 1;
    return (
      <div
        key={id}
        className="layer"
        data-state={isTop ? (layers.length > 1 ? "coming" : "there") : "going"}
        aria-hidden={!isTop}
        onAnimationEnd={(event) => {
          if (isTop && event.target === event.currentTarget) setLayers([top]);
        }}
      >
        <OnTop value={isTop}>{content}</OnTop>
      </div>
    );
  });
}

const wordStyle = (look: Look) =>
  ({
    "--veil": veil(look.color),
    color: look.color,
    fontFamily: fontFamily(look.font),
    fontWeight: look.bold ? 600 : 400,
    textTransform: look.capitals ? "uppercase" : "none",
    ...sideways(look.align),
    alignContent: { top: "start", middle: "center", bottom: "end" }[look.place],
  }) as CSSProperties;

const sideways = (align: Look["align"]) => ({
  textAlign: align,
  justifyContent: { left: "start", center: "center", right: "end" }[align],
});

/** The largest letters of a heading and of words, as a share of the screen's height. */
const messageSizes = {
  title: [0.17, 0.075],
  points: [0.105, 0.08],
  picture: [0, 0.06],
  side: [0.095, 0.07],
  cover: [0.15, 0.06],
  story: [0, 0.075],
} as const;

interface MessageProps {
  slide: Slide;
  still: boolean;
  onMissing?: (() => void) | undefined;
}

/** A slide that the church made: a heading, words or points, and a picture. */
function Message({ slide, still, onMissing }: MessageProps) {
  const { layout = "title", heading = "", text, image, video, look } = slide;
  const [headingSize, textSize] = messageSizes[layout];
  const hasPoints = text.split("\n").some(isPoint);
  // Points in the middle of the screen would each start somewhere else.
  const align = hasPoints && look.align === "center" ? "left" : look.align;
  const measured = measures(text, look) + heading + layout;
  return (
    <div
      className="screen-words message"
      style={wordStyle(look)}
      data-layout={layout}
      data-shadow={look.shadow}
      data-outline={look.outline}
      data-heading={heading !== ""}
      data-text={text.trim() !== ""}
    >
      {image && <Image key={image} {...{ image, still, onMissing }} />}
      {video && <Player key={video} kind="video" id={video} onMissing={onMissing} />}
      <div className="message-words">
        {heading !== "" && (
          <div
            className="message-heading"
            style={sideways(layout === "title" ? look.align : align)}
          >
            <FittedText
              key={measured}
              text={heading}
              size={look.size / 100}
              largest={headingSize}
              name="slide-heading"
            />
          </div>
        )}
        {text.trim() !== "" && (
          <div className="message-text" style={sideways(align)}>
            <FittedText
              key={measured}
              text={text}
              size={look.size / 100}
              largest={textSize}
              points
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Image({ image, still, onMissing }: Omit<MessageProps, "slide"> & { image: string }) {
  const [isLost, setIsLost] = useState(false);
  if (isLost) return null;
  const shown = {
    className: "screen-image",
    src: pictureUrl(image),
    onError: () => {
      setIsLost(true);
      onMissing?.();
    },
  };
  if (!/\.(mp4|webm)$/.test(image)) return <img alt="" draggable={false} {...shown} />;
  return <video autoPlay={!still} loop muted playsInline preload="auto" {...shown} />;
}

function Words({ slide: { text, footer, reference, look } }: { slide: Slide }) {
  return (
    <div
      className="screen-words"
      style={wordStyle(look)}
      data-shadow={look.shadow}
      data-outline={look.outline}
      data-reference={reference !== undefined}
    >
      <FittedText
        key={measures(text, look) + (reference ? "r" : "")}
        text={text}
        size={look.size / 100}
      />
      {reference && <cite>{reference}</cite>}
      {footer && <small>{footer}</small>}
    </div>
  );
}

/** Everything that changes how much room the words need. */
const measures = (text: string, { font, size, bold, capitals }: Look) =>
  JSON.stringify([text, font, size, bold, capitals]);

interface FittedTextProps {
  text: string;
  size: number;
  largest?: number;
  /** Shows lines that start with - as points. */
  points?: boolean;
  name?: string;
}

/** Give it all that it measures as its key, so a change is measured again. */
function FittedText(props: FittedTextProps) {
  const { text, size, largest: share = LARGEST_TEXT, points, name = "slide-text" } = props;
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.parentElement;
    if (!element || !parent) return undefined;
    const fit = () => {
      const style = getComputedStyle(parent);
      const width =
        parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const height =
        parent.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const screen = element.closest(".screen") ?? parent;
      const limit = screen.clientHeight * share * Math.max(size, 1);
      const largest = Math.max(SMALLEST_TEXT, Math.floor(limit));
      const largestWith = (whiteSpace: "pre" | "pre-wrap") => {
        element.style.whiteSpace = whiteSpace;
        return largestFittingSize(SMALLEST_TEXT, largest, (candidate) => {
          element.style.fontSize = `${candidate}px`;
          // scrollWidth is a whole number, so compare it with the width rounded up.
          return element.scrollWidth <= Math.ceil(width) && element.offsetHeight <= height;
        });
      };
      // A line that breaks leaves one word alone. Slightly smaller letters look better.
      const wrapped = largestWith("pre-wrap");
      const whole = largestWith("pre");
      const keepLines = whole >= wrapped * KEEP_LINES_FROM;
      element.style.whiteSpace = keepLines ? "pre" : "pre-wrap";
      // Smaller than usual is a share of what fits, so it also works for long verses.
      element.style.fontSize = `${(keepLines ? whole : wrapped) * Math.min(size, 1)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    return () => {
      observer.disconnect();
    };
  }, [size, share]);

  return (
    <div ref={ref} className="screen-text" data-testid={name}>
      {points
        ? text.split("\n").map((line, index) => (
            <span key={index} data-point={isPoint(line) ? "" : undefined}>
              {withoutPoint(line) || "\u200B"}
            </span>
          ))
        : text}
    </div>
  );
}
