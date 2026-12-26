import { currentSlide, inLook, turnAt } from "@bth/core";
import type { LiveState, ScreenView } from "@bth/core";
import { en } from "./en";
import { Screen } from "./Screen";
import { Stage } from "./Stage";
import { useNow } from "./useNow";
import "./output.css";

interface OutputScreenProps {
  live: LiveState;
  view: ScreenView;
  message: string | null;
  name?: string | null;
  still?: boolean;
  /** Only the projector is, so nothing is heard twice. */
  loud?: boolean;
  onMissing?: () => void;
}

/** One of the screens in the church. The operator sees the same one, only smaller. */
export function OutputScreen({ message, name, ...props }: OutputScreenProps) {
  return (
    <div className="output-screen" data-message={message !== null}>
      <Content {...props} />
      {message !== null && (
        <output className="screen-message">
          <span>{message}</span>
        </output>
      )}
      {name != null && <p className="screen-name">{name || en.screenWithoutName}</p>}
    </div>
  );
}

function Content({ live, view, ...rest }: Omit<OutputScreenProps, "message" | "name">) {
  const { step, cover, textHidden, logo, playing } = live;
  if (view.shows === "stage") return <Stage live={live} />;
  if (view.shows === "own") return <OwnSlides {...view} still={rest.still ?? false} />;
  const slide = currentSlide(live);
  return (
    <Screen
      slide={slide && view.shows === "words" ? inLook(slide, view.look) : slide}
      deck={live.deck?.slides}
      {...{ step, cover, textHidden, logo, playing }}
      {...rest}
    />
  );
}

interface OwnSlidesProps extends Omit<Extract<ScreenView, { shows: "own" }>, "shows"> {
  still: boolean;
}

function OwnSlides({ slides, seconds, still }: OwnSlidesProps) {
  // Slides can be a fraction of a second late, but never by a whole one.
  const now = useNow(1000);
  return <Screen slide={slides[turnAt(now, seconds, slides.length)] ?? null} still={still} />;
}
