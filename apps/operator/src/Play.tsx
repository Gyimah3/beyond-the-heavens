import { useEffect, useState } from "react";
import { journeyKey } from "@bth/core";
import type { Age, Journeys, Lesson, QuizQuestion, Traveller } from "@bth/core";
import { en, pictureUrl } from "@bth/ui";
import { ActivityIcon } from "./ActivityIcon";
import { BuildStory } from "./BuildStory";
import { HoldButton } from "./HoldButton";
import { Journey } from "./Journey";
import { AskGame, Pairs, Sorting, sortingRounds } from "./PlayGames";
import { playSound } from "./sounds";
import type { Sound } from "./sounds";
import { stopSpeaking } from "./speech";
import { useKeys } from "./useKeys";
import "./play.css";

const sides = ["journey", "alone", "games"] as const;
export type PlaySide = (typeof sides)[number];

/** Something a child can answer questions about. */
export interface PlaySource {
  id: string;
  title: string;
  picture?: string;
  questions: QuizQuestion[];
}

type GameName = "quiz" | "build" | "bubbles" | "pairs" | "order" | "verse";
const games = ["build", "bubbles", "pairs", "order", "verse"] as const;

interface PlayProps {
  /** What the child sees first. */
  side: PlaySide;
  age: Age;
  /** The stories of the app, with pictures and verses. */
  stories: Lesson[];
  sources: PlaySource[];
  /** Null while they are read. */
  journeys: Journeys | null;
  onJourneys: (journeys: Journeys) => void;
  sound: boolean;
  still: boolean;
  onLeave: () => void;
}

/** A place for children to play and learn by themselves. Nothing here reaches the projector. */
export function Play(props: PlayProps) {
  const { sources, stories, age, sound, still } = props;
  const [side, setSide] = useState(props.side);
  const [playing, setPlaying] = useState<{ game: GameName; source?: PlaySource } | null>(null);
  const [round, setRound] = useState(0);
  const [traveller, setTraveller] = useState<Traveller | null>(null);
  /** The story where the traveller is now. */
  const [stop, setStop] = useState<Lesson | null>(null);
  // No key may change what the church sees while a child has the keyboard.
  // While a picture is built, the arrows move its pieces. They go no further than this page.
  const isBuilding = playing?.game === "build";
  useKeys((key) => key !== "Tab" && !(isBuilding && key.startsWith("Arrow")), true);
  useEffect(() => stopSpeaking, []);

  const hear = (name: Sound) => sound && playSound(name);
  const start = (game: GameName, source?: PlaySource) => {
    hear("start");
    setRound((before) => before + 1);
    setPlaying(source ? { game, source } : { game });
  };
  const back = () => {
    stopSpeaking();
    setPlaying(null);
  };
  const all = sources.flatMap(({ questions }) => questions);
  const shared = {
    age,
    still,
    hear,
    onAgain: () => playing && start(playing.game, playing.source),
    onOther: back,
  };
  const isWalking = !playing && side === "journey";
  const isAtStop = isWalking && stop !== null;
  const fits = ({ questions }: PlaySource) =>
    questions.some(({ ages, kind }) => ages.includes(age) && kind !== "order");

  return (
    <main className="play" data-still={still}>
      <div className="play-top">
        {playing || isAtStop ? (
          <button
            type="button"
            className="play-back"
            onClick={() => {
              back();
              setStop(null);
            }}
          >
            {isAtStop ? en.journey.toMap : en.alone.otherGame}
          </button>
        ) : (
          <div className="play-sides">
            {sides.map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={side === one}
                onClick={() => setSide(one)}
              >
                {en.alone.sides[one]}
              </button>
            ))}
          </div>
        )}
        <HoldButton label={en.alone.leave} onHeld={props.onLeave} />
      </div>
      {isWalking && props.journeys && (
        <Journey
          {...{ age, still, hear, stories, traveller, stop }}
          onTraveller={setTraveller}
          onStop={setStop}
          journeys={props.journeys}
          onJourney={(who, journey) =>
            props.onJourneys({ ...props.journeys, [journeyKey(age, who)]: journey })
          }
        />
      )}
      {!playing && side === "alone" && (
        <section className="play-choices">
          <h1>{en.alone.whichStory}</h1>
          <div className="play-stories">
            <button type="button" className="play-all" onClick={() => start("quiz")}>
              <ActivityIcon name="alone" />
              <b>{en.allStories}</b>
            </button>
            {sources.filter(fits).map((source) => (
              <button key={source.id} type="button" onClick={() => start("quiz", source)}>
                {source.picture ? (
                  <img src={pictureUrl(source.picture)} alt="" draggable={false} />
                ) : (
                  <ActivityIcon name="stories" />
                )}
                <b>{source.title}</b>
              </button>
            ))}
          </div>
        </section>
      )}
      {!playing && side === "games" && (
        <section className="play-choices">
          <h1>{en.alone.whichGame}</h1>
          <div className="play-games">
            {games.map((game) => (
              <button key={game} type="button" data-game={game} onClick={() => start(game)}>
                <ActivityIcon name={game === "bubbles" ? "games" : game} />
                <b>{en.alone.games[game].name}</b>
                <span>{en.alone.games[game].about}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      {playing && (playing.game === "quiz" || playing.game === "bubbles") && (
        <AskGame
          key={round}
          {...shared}
          bubbles={playing.game === "bubbles"}
          questions={playing.source?.questions ?? all}
        />
      )}
      {isBuilding && <BuildStory key={round} {...shared} stories={stories} />}
      {playing?.game === "pairs" && <Pairs key={round} {...shared} stories={stories} />}
      {(playing?.game === "order" || playing?.game === "verse") && (
        <Sorting
          key={round}
          {...shared}
          rounds={() => sortingRounds(stories, age, playing.game === "verse")}
        />
      )}
    </main>
  );
}
