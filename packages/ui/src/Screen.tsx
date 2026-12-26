import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { isPoint, veil, withoutPoint } from "@bth/core";
import type { LiveState, Look, Slide, TransitionKind } from "@bth/core";
import { Backdrop } from "./Backdrop";
import { en } from "./en";
import { largestFittingSize } from "./fitText";
import { fontFamily } from "./fontFamily";
import { Mark } from "./Mark";
import { PageView } from "./PageView";
import { pictureUrl } from "./pictureUrl";
import { OnTop, Player, Playback } from "./Player";
import { QuizScreen } from "./QuizScreen";
import "./screen.css";

/** Seconds that slides take to melt into each other, unless a slide says something else. */
const FADE = 0.7;
const SMALLEST_TEXT = 1;
/** Largest text at the usual size, as a share of the screen's height. */
const LARGEST_TEXT = 0.14;
/** Lines stay whole when their letters can be at least this share of the size with breaks. */
const KEEP_LINES_FROM = 0.7;

interface ScreenProps {
  slide: Slide | null;
  /** All the slides it belongs to. The words of a song have one size on all of them. */
  deck?: Slide[] | undefined;
  /** How many steps of the slide are there. Without it, all of them. */
  step?: number;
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
  const { slide, step, cover = "none", textHidden = false, logo = null, still = false } = props;
  const { playing = null, loud = false } = props;
  const page = textHidden ? undefined : slide?.page;
  const { kind: change = "fade", time = FADE } = slide?.page?.transition ?? {};
  const melts = !still && !props.noFade;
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
              name={
                slide.page
                  ? JSON.stringify([slide.look, page])
                  : (slide.look.picture ?? slide.look.background + slide.look.glow)
              }
              slide={slide.page && slide.id}
              change={change}
              time={time}
              fade={melts && (slide.page?.transition ? change !== "none" : slide.look.fade)}
            >
              <Backdrop look={slide.look} still={still} onMissing={props.onMissing} />
              {page && <PageView {...{ page, still, step }} onMissing={props.onMissing} />}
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
              fade={slide.look.fade && melts}
            >
              {!textHidden &&
                !slide.page &&
                (slide.board ? (
                  <QuizScreen board={slide.board} still={still} onMissing={props.onMissing} />
                ) : slide.layout ? (
                  <Message slide={slide} still={still} onMissing={props.onMissing} />
                ) : (
                  <Words slide={slide} deck={props.deck} />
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
  slide: string | undefined;
  change: TransitionKind;
  content: ReactNode;
}

interface LayersProps {
  name: string;
  fade: boolean;
  /** The same slide with a change in it always melts, whatever its transition. */
  slide?: string | undefined;
  change?: TransitionKind;
  time?: number;
  children: ReactNode;
}

/** When the name changes, the old content makes room for the new one. */
function Layers({ name, fade, slide, change = "fade", time = FADE, children }: LayersProps) {
  const first = { id: 0, name, slide, change: "fade" as const, content: children };
  const [layers, setLayers] = useState<Layer[]>([first]);
  const top = layers.at(-1)!;
  if (top.name !== name) {
    const how = top.slide === slide ? "fade" : change;
    const next = { id: top.id + 1, name, slide, change: how, content: children };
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
        data-change={top.change}
        style={{ "--time": `${time}s` } as CSSProperties}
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

function Words({ slide, deck }: Pick<ScreenProps, "deck"> & { slide: Slide }) {
  const { text, footer, reference, look } = slide;
  const together = slide.section === undefined ? [] : songTexts(deck);
  return (
    <div
      className="screen-words"
      style={wordStyle(look)}
      data-shadow={look.shadow}
      data-outline={look.outline}
      data-reference={reference !== undefined}
    >
      <FittedText
        key={measures(text, look) + (reference ? "r" : "") + JSON.stringify(together)}
        text={text}
        together={together}
        size={look.size / 100}
      />
      {reference && <cite>{reference}</cite>}
      {footer && <small>{footer}</small>}
    </div>
  );
}

export const songTexts = (deck: Slide[] = []) => [
  ...new Set(deck.filter(({ section }) => section !== undefined).map(({ text }) => text)),
];

/** Everything that changes how much room the words need. */
const measures = (text: string, { font, size, bold, capitals }: Look) =>
  JSON.stringify([text, font, size, bold, capitals]);

interface FittedTextProps {
  text: string;
  size: number;
  largest?: number;
  /** Other texts that get the same size, so that nothing jumps between them. */
  together?: string[];
  /** Shows lines that start with - as points. */
  points?: boolean;
  name?: string;
}

/** Give it all that it measures as its key, so a change is measured again. */
export function FittedText(props: FittedTextProps) {
  const { text, size, largest: share = LARGEST_TEXT, points, name = "slide-text" } = props;
  const ref = useRef<HTMLDivElement>(null);
  const others = useRef(props.together ?? []);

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
      const measure = () => {
        const wrapped = largestWith("pre-wrap");
        const whole = largestWith("pre");
        return { whole, best: whole >= wrapped * KEEP_LINES_FROM ? whole : wrapped };
      };
      let shared = Infinity;
      const words = element.firstChild;
      if (words instanceof Text) {
        for (const other of others.current) {
          if (other === text) continue;
          words.data = other;
          shared = Math.min(shared, measure().best);
        }
        words.data = text;
      }
      const { whole, best } = measure();
      const chosen = Math.min(best, shared);
      element.style.whiteSpace = whole >= chosen ? "pre" : "pre-wrap";
      // Smaller than usual is a share of what fits, so it also works for long verses.
      element.style.fontSize = `${chosen * Math.min(size, 1)}px`;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(parent);
    return () => {
      observer.disconnect();
    };
  }, [text, size, share]);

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
