import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { currentSlide, nextIndex } from "@bth/core";
import type { LiveCommand, LiveState, Slide } from "@bth/core";
import { en, PageScreen, Screen } from "@bth/ui";
import { isWarning } from "../liveStatus";
import { editorWords as say, Tool } from "./controls";

interface PresenterViewProps {
  live: LiveState | null;
  title: string;
  notesOf: (slide: string) => string;
  status: string;
  reaching: boolean;
  still: boolean;
  alerts: ReactNode;
  covers: ReactNode;
  projector: ReactNode;
  send: (command: LiveCommand) => void;
  onEnd: () => void;
  onMissing: (slide: Slide | null) => void;
}

const noteSizes = [16, 19, 22, 26, 30, 36];

/** Only for the person who presents: what the church sees, what comes, the notes and the time. */
export function PresenterView(props: PresenterViewProps) {
  const { live, notesOf, status, reaching, still, send } = props;
  const [size, setSize] = useState(1);
  const list = useRef<HTMLOListElement>(null);
  const slides = live?.deck?.slides ?? [];
  const now = live && currentSlide(live);
  const steps = now?.page?.steps ?? 0;
  const step = live?.step ?? 0;
  const following = live && nextIndex(live, 1);
  const next = step < steps ? now : following == null ? null : slides[following];
  const notes = now ? notesOf(now.id) : "";

  useEffect(() => {
    list.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "center" });
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- when another slide is live
  }, [now?.id]);

  return (
    <div className="presenter">
      <header className="editor-title">
        <button type="button" onClick={props.onEnd}>
          {say.endShow}
          <kbd aria-hidden="true">Esc</kbd>
        </button>
        <h1>{props.title}</h1>
        <Clock />
        {props.projector}
      </header>
      {props.alerts}
      <main className="presenter-body">
        <figure data-testid="live" className="live" data-reaching={reaching}>
          <figcaption>
            <strong>{en.live}</strong>
            <output data-warning={isWarning(status)}>{status}</output>
          </figcaption>
          <div className="frame">
            {live && (now || live.cover !== "none") ? (
              <Screen
                slide={now}
                step={step}
                cover={live.cover}
                textHidden={live.textHidden}
                logo={live.logo}
                still={still}
                onMissing={() => props.onMissing(now)}
              />
            ) : (
              <p>{en.liveEmpty}</p>
            )}
          </div>
        </figure>
        <figure data-testid="next" className="next">
          <figcaption>
            <strong>{en.next}</strong>
            {step > 0 && <span>{say.stepOf(step, steps)}</span>}
          </figcaption>
          <div className="frame">
            {next?.page ? (
              <PageScreen
                still
                look={next.look}
                page={next.page}
                step={next === now ? step + 1 : 0}
              />
            ) : (
              <p>{next ? next.text : say.endOfSlides}</p>
            )}
          </div>
        </figure>
        <section className="presenter-notes" aria-label={say.notes}>
          <div>
            <strong>{say.notes}</strong>
            <Tool
              icon="smaller"
              label={say.smallerNotes}
              disabled={size === 0}
              onPress={() => setSize(size - 1)}
            />
            <Tool
              icon="larger"
              label={say.largerNotes}
              disabled={size === noteSizes.length - 1}
              onPress={() => setSize(size + 1)}
            />
          </div>
          {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- lets the keyboard scroll it */}
          <p tabIndex={0} data-testid="speaker-notes" style={{ fontSize: noteSizes[size] }}>
            {notes || <span>{say.noNotes}</span>}
          </p>
        </section>
      </main>
      <section aria-label={en.slides}>
        <ol className="presenter-slides" ref={list}>
          {slides.map((slide, index) => (
            <li key={slide.id}>
              <button
                type="button"
                aria-current={index === live?.index}
                data-hidden={slide.skipped === true}
                onClick={() => live?.deck && send({ type: "goLive", deck: live.deck, index })}
              >
                <span aria-hidden="true">
                  {slide.page && <PageScreen still look={slide.look} page={slide.page} />}
                </span>
                <b aria-hidden="true">{index + 1}</b>
                <i className="spoken">{en.slide(index + 1, index === live?.index)}</i>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <footer>
        <div>
          <button type="button" onClick={() => send({ type: "previous" })}>
            {en.previous}
            <kbd aria-hidden="true">←</kbd>
          </button>
          <button type="button" className="go" onClick={() => send({ type: "next" })}>
            {en.next}
            <kbd aria-hidden="true">→</kbd>
          </button>
          <output>{en.slideOf((live?.index ?? 0) + 1, slides.length)}</output>
        </div>
        {props.covers}
      </footer>
    </div>
  );
}

/** How long it has been, and what time it is. A sermon has to end some day. */
function Clock() {
  const [start, setStart] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(Math.floor((now - start) / 1000), 0);
  const two = (value: number) => `${Math.floor(value)}`.padStart(2, "0");
  return (
    <div className="presenter-clock">
      <span role="timer" aria-label={say.elapsed}>
        {two(seconds / 3600)}:{two((seconds / 60) % 60)}:{two(seconds % 60)}
      </span>
      <Tool
        icon="rotate"
        label={say.restartClock}
        onPress={() => {
          setStart(Date.now());
          setNow(Date.now());
        }}
      />
      <time>{new Date(now).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}</time>
    </div>
  );
}
