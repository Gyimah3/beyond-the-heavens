import { stageOf } from "@bth/core";
import type { LiveState, Slide } from "@bth/core";
import { en } from "./en";
import { useNow } from "./useNow";
import { FittedText, Screen, songTexts } from "./Screen";

const clock = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

/** The largest letters, as a share of the height: these are read from far, and at a glance. */
const NOW = 0.125;
const NEXT = 0.062;

/** For the choir and the speaker: what is shown now, what comes next, and the time. */
export function Stage({ live }: { live: LiveState }) {
  const { now, next } = stageOf(live);
  const time = useNow(1000);
  const hidden =
    live.cover === "none"
      ? live.textHidden && en.churchSeesNoWords
      : en.churchSeesCover[live.cover];
  return (
    <div className="screen stage-screen">
      <div className="stage-top">
        <b>{nameOf(now) || live.deck?.title}</b>
        {hidden && now && <em>{hidden}</em>}
        <time data-testid="stage-clock">{clock.format(time)}</time>
      </div>
      <div className="stage-now" data-testid="stage-now">
        {now ? <Part slide={now} deck={live.deck?.slides} largest={NOW} /> : <p>{en.stageEmpty}</p>}
      </div>
      <div className="stage-next" data-testid="stage-next">
        <b>{next ? [en.stageNext, nameOf(next)].filter(Boolean).join(" · ") : en.stageEnd}</b>
        {next && (
          <div>
            <Part slide={next} largest={NEXT} />
          </div>
        )}
      </div>
    </div>
  );
}

const nameOf = (slide: Slide | null) =>
  slide?.section ? en.section(slide.section) : (slide?.reference ?? "");

/** Plain words are drawn large. Anything with pictures is shown as the church sees it. */
function Part({
  slide,
  deck,
  largest,
}: {
  slide: Slide;
  deck?: Slide[] | undefined;
  largest: number;
}) {
  if (slide.page || slide.board || slide.layout) {
    return (
      <div className="stage-picture">
        <Screen slide={slide} still />
      </div>
    );
  }
  const together = slide.section === undefined ? [] : songTexts(deck);
  return (
    <FittedText
      key={JSON.stringify([slide.text, together])}
      text={slide.text}
      size={1}
      largest={largest}
      together={together}
      name="stage-text"
    />
  );
}
