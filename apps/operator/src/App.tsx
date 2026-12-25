import { useEffect, useMemo, useState } from "react";
import { currentSlide } from "@bth/core";
import type { LiveCommand } from "@bth/core";
import type {
  OperatorBridge,
  ProjectorChoice,
  ProjectorStatus,
  StorageProblem,
} from "@bth/protocol";
import { en, Screen, useLiveState } from "@bth/ui";
import { ProjectorPicker } from "./ProjectorPicker";
import { commandForKey } from "./shortcuts";
import { textToSlides } from "./textToSlides";

const storageMessages: Record<StorageProblem, string> = {
  damaged: en.storageDamaged,
  newer: en.storageNewer,
  unavailable: en.storageUnavailable,
};

interface AppProps {
  bridge: OperatorBridge;
  savedDraft: string;
  savedProjector: ProjectorStatus;
  storageProblem: StorageProblem | null;
}

export function App({ bridge, savedDraft, savedProjector, storageProblem }: AppProps) {
  const live = useLiveState(bridge);
  const [projector, setProjector] = useState(savedProjector);
  const [draft, setDraft] = useState(savedDraft);
  const [selected, setSelected] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  const slides = useMemo(() => textToSlides(draft), [draft]);
  const index = Math.min(selected, Math.max(slides.length - 1, 0));

  useEffect(() => bridge.onProjector(setProjector), [bridge]);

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
      const isTextField = target?.closest("textarea, input, select") != null;
      const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
      const type = commandForKey(event.key, { isTextField, hasModifier });
      if (type) {
        // Also stops Space from pressing the button that was clicked last.
        event.preventDefault();
        // A held key must not flash the screen or race through slides.
        if (!event.repeat) send({ type });
      } else if (event.key === "Enter" && !isTextField && !hasModifier && !event.repeat) {
        if (!target?.closest("button")) goLive();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const toggles = [
    { type: "black", label: en.black, on: live?.cover === "black" },
    { type: "clear", label: en.clear, on: live?.textHidden === true },
    { type: "logo", label: en.logo, on: live?.cover === "logo" },
  ] as const;

  return (
    <main>
      <header>
        <h1>{en.appName}</h1>
        <ProjectorPicker status={projector} onChoose={choose} />
      </header>

      {storageProblem && <p role="alert">{storageMessages[storageProblem]}</p>}
      {projector.output === "disconnected" && <p role="alert">{en.projectorDisconnected}</p>}
      {problem && <p role="alert">{problem}</p>}

      <section className="editor">
        <label htmlFor="draft">{en.textToShow}</label>
        <textarea
          id="draft"
          aria-describedby="draft-hint"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            void bridge.saveDraft(event.target.value);
          }}
        />
        <small id="draft-hint">{en.textHint}</small>
        <ol aria-label={en.slides}>
          {slides.map((slide, position) => (
            <li key={slide.id}>
              <button
                type="button"
                aria-label={en.slide(position + 1)}
                aria-pressed={position === index}
                onClick={() => setSelected(position)}
              >
                {slide.text}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <section className="screens">
        <figure data-testid="preview">
          <figcaption>{en.preview}</figcaption>
          <div className="box">
            <Screen slide={slides[index] ?? null} />
          </div>
        </figure>
        <figure data-testid="live" className="live">
          <figcaption>{en.live}</figcaption>
          <div className="box">
            {live && (
              <Screen slide={currentSlide(live)} cover={live.cover} textHidden={live.textHidden} />
            )}
          </div>
        </figure>
        <div className="controls">
          <button type="button" className="go" disabled={slides.length === 0} onClick={goLive}>
            {en.goLive}
          </button>
          <button type="button" onClick={() => send({ type: "previous" })}>
            {en.previous}
          </button>
          <button type="button" onClick={() => send({ type: "next" })}>
            {en.next}
          </button>
          {toggles.map(({ type, label, on }) => (
            <button key={type} type="button" aria-pressed={on} onClick={() => send({ type })}>
              {label}
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
