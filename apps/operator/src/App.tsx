import { useEffect, useMemo, useState } from "react";
import { currentSlide } from "@bth/core";
import type { LiveCommand } from "@bth/core";
import type {
  OperatorBridge,
  ProjectorChoice,
  ProjectorStatus,
  StorageProblem,
} from "@bth/protocol";
import { en, Mark, Screen, useLiveState } from "@bth/ui";
import { liveStatus } from "./liveStatus";
import { ProjectorPicker } from "./ProjectorPicker";
import { commandForKey, createBounceFilter } from "./shortcuts";
import { textToSlides } from "./textToSlides";
import { useLook } from "./useLook";

const storageMessages: Record<StorageProblem, string> = {
  damaged: en.storageDamaged,
  newer: en.storageNewer,
  unavailable: en.storageUnavailable,
  notSaving: en.storageNotSaving,
};

const isBounce = createBounceFilter();

interface AppProps {
  bridge: OperatorBridge;
  savedDraft: string;
  savedProjector: ProjectorStatus;
  savedStorageProblem: StorageProblem | null;
}

export function App({ bridge, savedDraft, savedProjector, savedStorageProblem }: AppProps) {
  const live = useLiveState(bridge);
  const [projector, setProjector] = useState(savedProjector);
  const [storageProblem, setStorageProblem] = useState(savedStorageProblem);
  const [draft, setDraft] = useState(savedDraft);
  const [selected, setSelected] = useState(0);
  const [look, setLook] = useLook();
  const [problem, setProblem] = useState<string | null>(null);

  const slides = useMemo(() => textToSlides(draft), [draft]);
  const index = Math.min(selected, Math.max(slides.length - 1, 0));

  useEffect(() => bridge.onProjector(setProjector), [bridge]);
  useEffect(() => bridge.onStorageProblem(setStorageProblem), [bridge]);

  const send = (command: LiveCommand) => {
    bridge.send(command).then(
      () => setProblem(null),
      () => setProblem(en.couldNotShow),
    );
  };
  const goLive = () => {
    if (slides.length === 0) return;
    send({ type: "goLive", index, deck: { itemId: "text", kind: "text", title: "", slides } });
  };
  const choose = (choice: ProjectorChoice | null) => {
    bridge.chooseProjector(choice).then(
      () => setProblem(null),
      () => setProblem(en.couldNotChoose),
    );
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const isTextField = target?.closest("textarea, input, select:open") != null;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      if (target?.closest("select") && !isTextField && !hasModifier) {
        // On a closed list these open it or leave it. Any other key would change the projector.
        if ([" ", "Enter", "Tab"].includes(event.key)) return;
        if (event.key.length === 1 || event.key === "Home" || event.key === "End") {
          event.preventDefault();
        }
      }
      const type = commandForKey(event.key, { isTextField, hasModifier });
      if (type) {
        // Also stops Space from pressing the button that was clicked last.
        event.preventDefault();
        // A held key must not flash the screen or race through slides.
        if (!isBounce(event.key, event.timeStamp) && !event.repeat) send({ type });
      } else if (event.key === "Enter" && !isTextField && !hasModifier) {
        const button = target?.closest("button");
        const isChosenSlide = button?.matches("ol [aria-pressed=true]");
        if (button && !isChosenSlide && !event.repeat) return;
        event.preventDefault();
        if (!event.repeat) goLive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const onScreen = live && currentSlide(live);
  const reaching = projector.output === "on" && onScreen !== null;
  const otherLook = look === "service" ? "daylight" : "service";
  const toggles = [
    { type: "black", label: en.black, shortcut: "B", on: live?.cover === "black" },
    { type: "clear", label: en.clear, shortcut: "C", on: live?.textHidden === true },
    { type: "logo", label: en.logo, shortcut: "L", on: live?.cover === "logo" },
  ] as const;

  return (
    <div className="app">
      <header>
        <Mark small />
        <h1>{en.appName}</h1>
        <button type="button" className="quiet" onClick={() => setLook(otherLook)}>
          {otherLook === "daylight" ? en.daylightLook : en.serviceLook}
        </button>
        <ProjectorPicker status={projector} onChoose={choose} />
      </header>

      <main>
        <div className="alerts">
          {storageProblem && <p role="alert">{storageMessages[storageProblem]}</p>}
          {projector.output === "disconnected" && <p role="alert">{en.projectorDisconnected}</p>}
          {projector.output === "blocked" && <p role="alert">{en.projectorBlocked}</p>}
          {problem && <p role="alert">{problem}</p>}
        </div>

        <section className="editor">
          <label htmlFor="draft">{en.textToShow}</label>
          <textarea
            id="draft"
            aria-describedby="draft-hint"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              bridge.saveDraft(event.target.value).catch(() => setStorageProblem("notSaving"));
            }}
          />
          <small id="draft-hint">{en.textHint}</small>
        </section>

        <section className="stage">
          <figure data-testid="preview">
            <figcaption>
              <strong>{en.preview}</strong>
              <span>{en.previewHint}</span>
            </figcaption>
            <div className="frame">
              {slides[index] ? <Screen slide={slides[index]} /> : <p>{en.previewEmpty}</p>}
            </div>
          </figure>
          <figure data-testid="live" className="live" data-reaching={reaching}>
            <figcaption>
              <strong>{en.live}</strong>
              <output>{liveStatus(live, projector)}</output>
            </figcaption>
            <div className="frame">
              {live && (onScreen || live.cover !== "none") ? (
                <Screen slide={onScreen} cover={live.cover} textHidden={live.textHidden} />
              ) : (
                <p>{en.liveEmpty}</p>
              )}
            </div>
          </figure>

          <ol aria-label={en.slides}>
            {slides.map((slide, position) => {
              const isLive = onScreen?.id === slide.id && onScreen.text === slide.text;
              return (
                <li key={slide.id}>
                  <button
                    type="button"
                    aria-pressed={position === index}
                    data-live={isLive}
                    onClick={() => setSelected(position)}
                  >
                    <b aria-hidden="true">{position + 1}</b>
                    <i className="spoken">{en.slide(position + 1, isLive)}</i>
                    <span>{slide.text}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      </main>

      <footer>
        <div>
          <button type="button" onClick={() => send({ type: "previous" })}>
            {en.previous}
            <kbd aria-hidden="true">←</kbd>
          </button>
          <button type="button" className="go" disabled={slides.length === 0} onClick={goLive}>
            {en.goLive}
          </button>
          <button type="button" onClick={() => send({ type: "next" })}>
            {en.next}
            <kbd aria-hidden="true">→</kbd>
          </button>
        </div>
        <div>
          {toggles.map(({ type, label, shortcut, on }) => (
            <button key={type} type="button" aria-pressed={on} onClick={() => send({ type })}>
              {label}
              <kbd aria-hidden="true">{shortcut}</kbd>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
