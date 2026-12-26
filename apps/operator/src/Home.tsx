import { useState } from "react";
import type { CSSProperties } from "react";
import { findTheme, veil } from "@bth/core";
import type { LiveState, Slide, Theme } from "@bth/core";
import type { OperatorBridge, SongSettings } from "@bth/protocol";
import { Backdrop, en, pictureUrl, Screen } from "@bth/ui";
import { greeting } from "./greeting";
import { RecentSongs } from "./RecentSongs";

export type Task = "worship" | "service" | "bible" | "text" | "slides" | "song" | "looks";

/** Each becomes a button once it works. Until then it must not look like one. */
const laterParts = ["study", "management"] as const;
const pictures = { study: "candlelight", management: "mountains" };

interface HomeProps {
  bridge: OperatorBridge;
  settings: SongSettings;
  themes: Theme[];
  still: boolean;
  live: LiveState | null;
  onScreen: Slide | null;
  /** Whether the church really sees what is live. */
  reaching: boolean;
  onTask: (task: Task) => void;
  onChildren: () => void;
  onOpenSong: (id: string) => void;
}

/** Where every part of the suite starts. A new part gets its own place here once it works. */
export function Home(props: HomeProps) {
  const { bridge, settings, themes, still, live, onScreen, reaching, onTask } = props;
  const [hour] = useState(() => new Date().getHours());
  // The church's own look, if it has a picture. A plain colour would make a dull welcome.
  const chosen = findTheme(themes, undefined, settings.theme).look;
  const look = chosen.picture ? chosen : findTheme(themes, "river", "river").look;
  const colors = { "--ink": look.color, "--behind": veil(look.color) } as CSSProperties;

  return (
    <main className="home">
      <div className="greeting">
        {settings.logo && (
          <img
            src={pictureUrl(settings.logo)}
            alt=""
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
        <h1>{greeting(hour, settings.churchName)}</h1>
      </div>

      <div className="parts">
        <section className="hero" style={colors} data-reaching={reaching}>
          <Backdrop look={look} still={still} />
          <div className="hero-words">
            <h2>{en.worship}</h2>
            <p>{en.worshipAbout}</p>
            <button type="button" onClick={() => onTask("worship")}>
              {onScreen ? en.backToWorship : en.start}
              <kbd aria-hidden="true">↵</kbd>
            </button>
          </div>
          {live && onScreen && (
            <figure>
              <div className="frame">
                <Screen
                  slide={onScreen}
                  deck={live.deck?.slides}
                  cover={live.cover}
                  textHidden={live.textHidden}
                  logo={live.logo}
                  still={still}
                />
              </div>
              <figcaption>{reaching ? en.onScreenNow : en.projectorIsOff}</figcaption>
            </figure>
          )}
        </section>
        <div className="beside">
          <button type="button" className="children-part" onClick={props.onChildren}>
            <img src={pictureUrl("lesson:water-6")} alt="" />
            <b>{en.children}</b>
            <span>{en.childrenAbout}</span>
          </button>
          <ul className="later" aria-label={en.comingLater}>
            {laterParts.map((part) => (
              <li key={part}>
                <Backdrop look={findTheme(themes, pictures[part], "river").look} still />
                <div>
                  <h2>{en.laterParts[part].name}</h2>
                  <p>{en.laterParts[part].about}</p>
                </div>
                <small>{en.comingLater}</small>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="home-more">
        <RecentSongs bridge={bridge} none={en.noneUsedYet} onOpen={props.onOpenSong} />
        <section>
          <h2>{en.quickStart}</h2>
          <ul>
            {(["service", "bible", "text", "slides", "song", "looks"] as const).map((task) => (
              <li key={task}>
                <button type="button" onClick={() => onTask(task)}>
                  <b>{en.tasks[task]}</b>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
