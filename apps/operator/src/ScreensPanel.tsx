import { useEffect, useState } from "react";
import {
  FRONT,
  initialLiveState,
  LEAST_TURN,
  LONGEST_MESSAGE,
  MOST_SCREENS,
  MOST_TURN,
  screenKinds,
} from "@bth/core";
import type { LiveState, PresentationResult, Theme } from "@bth/core";
import type {
  DisplayInfo,
  MoreScreen,
  OperatorBridge,
  ProjectorChoice,
  ProjectorStatus,
  ScreenStatus,
} from "@bth/protocol";
import { en, OutputScreen } from "@bth/ui";
import type { ScreenDesk } from "./useScreens";

interface ScreensPanelProps {
  bridge: OperatorBridge;
  desk: ScreenDesk;
  projector: ProjectorStatus;
  live: LiveState | null;
  themes: Theme[];
  churchTheme: string;
  still: boolean;
  onRemoved: (screen: MoreScreen, position: number) => void;
}

const ownSeconds = 10;

export function ScreensPanel(props: ScreensPanelProps) {
  const { bridge, desk, projector, themes, churchTheme, still, onRemoved } = props;
  const { screens, message } = desk.status;
  const live = props.live ?? initialLiveState;
  const [ownSlides, setOwnSlides] = useState<PresentationResult[]>([]);
  useEffect(() => {
    void bridge.searchPresentations("").then(setOwnSlides, () => setOwnSlides([]));
  }, [bridge]);

  /** Only one is being changed, so that the pictures of all of them stay in sight. */
  const [open, setOpen] = useState<string | null>(null);

  const messageOn = (id: string) => (message?.on.includes(id) ? message.text : null);
  /** Who has a display already, by its id. */
  const owners = new Map<number, string>();
  if (projector.choice?.type === "display") owners.set(projector.choice.id, en.projector);
  for (const { choice, name } of screens) {
    if (choice?.type === "display") owners.set(choice.id, name || en.screenWithoutName);
  }
  const add = () => {
    const free = projector.displays.find(({ id, hasOperator }) => !hasOperator && !owners.has(id));
    const id = crypto.randomUUID();
    setOpen(id);
    desk.change((before) => [
      ...before,
      {
        id,
        name: en.newScreenName(before.length + 2),
        shows: "same",
        seconds: ownSeconds,
        choice: free ? choiceOf(free) : null,
      },
    ]);
  };
  return (
    <section className="screens" aria-label={en.screens}>
      <MessageForm desk={desk} />
      <ul>
        {screens.map((screen, position) => (
          <li key={screen.id}>
            <ScreenCard
              {...{ screen, live, themes, churchTheme, still, ownSlides, owners }}
              displays={projector.displays}
              message={messageOn(screen.id)}
              isOpen={open === screen.id}
              onOpen={(isOpen) => setOpen(isOpen ? screen.id : null)}
              onChange={(part) =>
                desk.change((before) =>
                  before.map((one) => (one.id === screen.id ? { ...one, ...part } : one)),
                )
              }
              onRefresh={() => desk.refresh(screen.id)}
              onRemove={() => {
                desk.change((before) => before.filter(({ id }) => id !== screen.id));
                onRemoved(screen, position);
              }}
            />
          </li>
        ))}
      </ul>
      {screens.length === 0 && <p className="screens-about">{en.noScreens}</p>}
      <div className="screens-end">
        {screens.length < MOST_SCREENS && (
          <button type="button" onClick={add}>
            {en.addScreen}
          </button>
        )}
        {screens.length > 0 && (
          <button
            type="button"
            className="quiet"
            title={en.whichIsWhichHint}
            onClick={desk.showNames}
          >
            {en.whichIsWhich}
          </button>
        )}
      </div>
    </section>
  );
}

function MessageForm({ desk }: { desk: ScreenDesk }) {
  const { status, draft, setDraft, without, setWithout, say } = desk;
  const { screens, message } = status;
  const all = [
    { id: FRONT, name: en.projector },
    ...screens.map(({ id, name }) => ({ id, name: name || en.screenWithoutName })),
  ];
  const on = all.map(({ id }) => id).filter((id) => !without.includes(id));
  const text = draft.trim();
  const isShown =
    message?.text === text && all.every(({ id }) => message.on.includes(id) === on.includes(id));
  return (
    <form
      className="message-form"
      data-showing={message !== null}
      onSubmit={(event) => {
        event.preventDefault();
        if (text !== "" && on.length > 0) say({ text, on });
      }}
    >
      <label htmlFor="short-message">{en.shortMessage}</label>
      <input
        id="short-message"
        type="text"
        autoComplete="off"
        maxLength={LONGEST_MESSAGE}
        placeholder={en.messageExample}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      {screens.length > 0 && (text !== "" || message) && (
        <fieldset>
          <legend>{en.messageOn}</legend>
          {all.map(({ id, name }) => (
            <label key={id} className="check">
              <input
                type="checkbox"
                checked={!without.includes(id)}
                onChange={(event) =>
                  setWithout(
                    event.target.checked ? without.filter((one) => one !== id) : [...without, id],
                  )
                }
              />
              {name}
            </label>
          ))}
        </fieldset>
      )}
      <div>
        <button
          type="submit"
          className={message ? "" : "main"}
          disabled={text === "" || on.length === 0 || isShown}
        >
          {message ? en.changeShortMessage : en.showMessage}
        </button>
        {message && (
          <button type="button" className="main" onClick={() => say(null)}>
            {en.takeMessageAway}
          </button>
        )}
      </div>
    </form>
  );
}

interface ScreenCardProps {
  screen: ScreenStatus;
  live: LiveState;
  message: string | null;
  displays: DisplayInfo[];
  owners: Map<number, string>;
  themes: Theme[];
  churchTheme: string;
  ownSlides: PresentationResult[];
  still: boolean;
  isOpen: boolean;
  onOpen: (isOpen: boolean) => void;
  onChange: (part: Partial<MoreScreen>) => void;
  onRefresh: () => void;
  onRemove: () => void;
}

function ScreenCard(props: ScreenCardProps) {
  const { screen, isOpen } = props;
  const { shows, output } = screen;
  const shownName = screen.name || en.screenWithoutName;
  return (
    <fieldset className="screen-card" aria-label={shownName}>
      <div className="frame" data-on={output === "on"}>
        <OutputScreen
          live={props.live}
          view={screen.view}
          message={props.message}
          still={props.still}
        />
      </div>
      <div>
        <b>{shownName}</b>
        <small data-state={output}>
          {output === "on" ? en.screenKinds[shows][0] : en.screenIs[output]}
        </small>
        <button type="button" aria-expanded={isOpen} onClick={() => props.onOpen(!isOpen)}>
          {isOpen ? en.done : en.change}
          <span className="spoken"> {shownName}</span>
        </button>
      </div>
      {isOpen && <ScreenFields {...props} />}
      {screen.isChanged && (
        <div className="older">
          <span>{shows === "own" ? en.slidesChanged : en.themeChanged}</span>
          <button type="button" onClick={props.onRefresh}>
            {shows === "own" ? en.showNewest : en.showNewTheme}
          </button>
        </div>
      )}
    </fieldset>
  );
}

function ScreenFields(props: ScreenCardProps) {
  const { screen, themes, ownSlides, onChange } = props;
  const { shows } = screen;
  // Its own, because the answer of the main process comes a moment after each letter.
  const [name, setName] = useState(screen.name);
  const [seconds, setSeconds] = useState(`${screen.seconds}`);
  const at = (part: string) => `${screen.id}-${part}`;
  return (
    <>
      <p>
        <label htmlFor={at("name")}>{en.screenName}</label>
        <input
          id={at("name")}
          type="text"
          maxLength={60}
          autoComplete="off"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            onChange({ name: event.target.value });
          }}
        />
      </p>
      <p>
        <label htmlFor={at("display")}>{en.shownOn}</label>
        <DisplaySelect {...props} id={at("display")} />
      </p>
      <div className="kinds">
        {screenKinds.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={shows === kind}
            onClick={() => onChange({ shows: kind })}
          >
            <b>{en.screenKinds[kind][0]}</b>
            <span>{en.screenKinds[kind][1]}</span>
          </button>
        ))}
      </div>
      {shows === "words" && (
        <p>
          <label htmlFor={at("theme")}>{en.screenTheme}</label>
          <select
            id={at("theme")}
            value={screen.theme ?? props.churchTheme}
            onChange={(event) => {
              onChange({ theme: event.target.value });
              event.target.blur();
            }}
          >
            {themes.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.name}
              </option>
            ))}
          </select>
        </p>
      )}
      {shows === "own" && (
        <>
          <p>
            <label htmlFor={at("slides")}>{en.screenSlides}</label>
            <select
              id={at("slides")}
              value={ownSlides.some(({ id }) => id === screen.slides) ? screen.slides : ""}
              onChange={(event) => {
                onChange({ slides: event.target.value });
                event.target.blur();
              }}
            >
              <option value="" disabled>
                {en.chooseSlides}
              </option>
              {ownSlides.map(({ id, title }) => (
                <option key={id} value={id}>
                  {title || en.newSlides}
                </option>
              ))}
            </select>
            {ownSlides.length === 0 && <small>{en.noSlidesYet}</small>}
          </p>
          <p>
            <label htmlFor={at("seconds")}>{en.secondsEachSlide}</label>
            <input
              id={at("seconds")}
              type="number"
              min={LEAST_TURN}
              max={MOST_TURN}
              value={seconds}
              onChange={(event) => {
                setSeconds(event.target.value);
                const wanted = event.target.valueAsNumber;
                if (wanted >= LEAST_TURN && wanted <= MOST_TURN) onChange({ seconds: wanted });
              }}
              onBlur={() => setSeconds(`${screen.seconds}`)}
            />
          </p>
        </>
      )}
      <button type="button" className="quiet" onClick={props.onRemove}>
        {en.removeScreen(screen.name || en.screenWithoutName)}
      </button>
    </>
  );
}

const MISSING = "missing";

function DisplaySelect({
  id,
  screen,
  displays,
  owners,
  onChange,
}: Pick<ScreenCardProps, "screen" | "displays" | "owners" | "onChange"> & { id: string }) {
  const { choice, output } = screen;
  const isMissing = output === "disconnected" && choice?.type === "display";
  const own = choice?.type === "display" ? choice.id : null;
  const value = isMissing ? MISSING : choice?.type === "window" ? "window" : `${own ?? "off"}`;
  return (
    <select
      id={id}
      value={value}
      onChange={(event) => {
        const wanted = event.target.value;
        const display = displays.find((one) => `${one.id}` === wanted);
        if (wanted === "window") onChange({ choice: { type: "window" } });
        else if (display) onChange({ choice: choiceOf(display) });
        else if (wanted === "off") onChange({ choice: null });
        event.target.blur();
      }}
    >
      <option value="off">{en.notChosen}</option>
      {displays.map((display) => {
        const owner = display.id === own ? undefined : owners.get(display.id);
        const about = display.hasOperator ? en.operatorIsHere : owner && en.usedBy(owner);
        return (
          <option key={display.id} value={display.id} disabled={about !== undefined}>
            {en.projectorDisplay(display.label, display.width, display.height)}
            {about && ` – ${about}`}
          </option>
        );
      })}
      {isMissing && (
        <option value={MISSING}>
          {en.projectorDisplay(choice.label, choice.width, choice.height)} – {en.notConnected}
        </option>
      )}
      <option value="window">{en.projectorWindow}</option>
    </select>
  );
}

const choiceOf = ({ id, label, width, height }: DisplayInfo): ProjectorChoice => ({
  type: "display",
  id,
  label,
  width,
  height,
});
