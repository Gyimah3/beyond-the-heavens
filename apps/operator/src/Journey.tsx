import { useState } from "react";
import type { CSSProperties } from "react";
import {
  arriveAt,
  journeyKey,
  journeyQuestions,
  journeyStars,
  newJourney,
  nextStop,
  travellers,
} from "@bth/core";
import type {
  Age,
  Journey as Way,
  Journeys,
  Lesson,
  QuizQuestion,
  StopResult,
  Traveller,
} from "@bth/core";
import { en, pictureUrl } from "@bth/ui";
import { HoldButton } from "./HoldButton";
import { AskGame, Listen, Sorting, sortingRounds, StarRow } from "./PlayGames";
import type { Sound } from "./sounds";
import { stopSpeaking } from "./speech";
import { TravellerIcon } from "./TravellerIcon";
import "./journey.css";

interface JourneyProps {
  age: Age;
  still: boolean;
  hear: (sound: Sound) => void;
  /** In the order of the way. */
  stories: Lesson[];
  journeys: Journeys;
  traveller: Traveller | null;
  onTraveller: (traveller: Traveller | null) => void;
  /** The story that is open. Null shows the map. */
  stop: Lesson | null;
  onStop: (stop: Lesson | null) => void;
  onJourney: (traveller: Traveller, journey: Way) => void;
}

/** After so many stories the app says that it is time to rest. */
const FAR = 2;

/** A way through the stories of the Bible that a child can go on with another day. */
export function Journey(props: JourneyProps) {
  const { age, journeys, traveller, stories, stop, hear } = props;
  /** Stories since this child sat down. */
  const [walked, setWalked] = useState(0);
  if (!traveller) {
    return (
      <section className="travellers">
        <h1>{en.journey.who}</h1>
        <p>{en.journey.whoAbout}</p>
        <div>
          {travellers.map((one) => {
            const count = Object.keys(journeys[journeyKey(age, one)]?.stops ?? {}).length;
            return (
              <button
                key={one}
                type="button"
                onClick={() => {
                  hear("start");
                  setWalked(0);
                  props.onTraveller(one);
                }}
              >
                <TravellerIcon name={one} />
                <b>{en.journey.travellers[one]}</b>
                {count > 0 && <small>{en.journey.stopsDone(count, stories.length)}</small>}
              </button>
            );
          })}
        </div>
      </section>
    );
  }
  const journey = journeys[journeyKey(age, traveller)] ?? newJourney;
  if (!stop) return <JourneyMap {...props} traveller={traveller} journey={journey} />;
  return (
    <Stop
      key={stop.id}
      {...{ age, hear, traveller, journey, stories }}
      still={props.still}
      story={stop}
      isFar={walked >= FAR}
      onArrive={(result) => {
        setWalked(walked + 1);
        props.onJourney(traveller, arriveAt(journey, stop.id, result));
      }}
      onMap={() => props.onStop(null)}
      onNextChild={() => {
        props.onStop(null);
        props.onTraveller(null);
      }}
    />
  );
}

const IN_ROW = 5;

/** The way goes to the right, turns, and comes back below, in percent of the map. */
function placeOf(at: number, count: number) {
  const row = Math.floor(at / IN_ROW);
  const column = row % 2 === 0 ? at % IN_ROW : IN_ROW - 1 - (at % IN_ROW);
  const rows = Math.ceil(count / IN_ROW);
  return {
    x: ((column + 0.5) / IN_ROW) * 100,
    // Every second stop lies a little lower, like a path over hills.
    y: ((row + (column % 2 === 0 ? 0.36 : 0.46)) / rows) * 100,
  };
}

function pathBetween(at: number, count: number): string {
  const from = placeOf(at, count);
  const to = placeOf(at + 1, count);
  if (from.x !== to.x) {
    const middle = (from.x + to.x) / 2;
    return `M${from.x} ${from.y}C${middle} ${from.y} ${middle} ${to.y} ${to.x} ${to.y}`;
  }
  const side = from.x > 50 ? 105 : -5;
  return `M${from.x} ${from.y}C${side} ${from.y} ${side} ${to.y} ${to.x} ${to.y}`;
}

function JourneyMap(props: JourneyProps & { traveller: Traveller; journey: Way }) {
  const { stories, journey, traveller } = props;
  const next = nextStop(
    journey,
    stories.map(({ id }) => id),
  );
  return (
    <section className="journey">
      <header>
        <TravellerIcon name={traveller} />
        <h1>{next ? en.journey.where : en.journey.finished}</h1>
        <button type="button" onClick={() => props.onTraveller(null)}>
          {en.journey.someoneElse}
        </button>
      </header>
      <div
        className="journey-map"
        style={{ "--rows": Math.ceil(stories.length / IN_ROW) } as CSSProperties}
      >
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {stories.slice(1).map(({ id }, at) => (
            <path
              key={id}
              d={pathBetween(at, stories.length)}
              data-walked={journey.stops[stories[at]!.id] !== undefined}
            />
          ))}
        </svg>
        <ol>
          {stories.map((story, at) => {
            const { x, y } = placeOf(at, stories.length);
            const stars = journey.stops[story.id];
            return (
              <li key={story.id} style={{ left: `${x}%`, top: `${y}%` }}>
                <button
                  type="button"
                  data-state={stars ? "done" : story.id === next ? "next" : "open"}
                  onClick={() => {
                    props.hear("start");
                    props.onStop(story);
                  }}
                >
                  <span className="journey-picture">
                    <img src={pictureUrl(story.picture)} alt="" draggable={false} />
                  </span>
                  {story.id === next && <TravellerIcon name={traveller} />}
                  <span className="only-heard">{en.journey.stop(at + 1, story.title)}</span>
                  <b aria-hidden="true">{story.title}</b>
                  {stars && <StarRow count={stars} />}
                  {story.id === next && <small>{en.journey.next}</small>}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {Object.keys(journey.stops).length > 0 && (
        <HoldButton
          label={en.journey.startAgain}
          onHeld={() => props.onJourney(traveller, newJourney)}
        />
      )}
    </section>
  );
}

interface StopProps {
  age: Age;
  still: boolean;
  hear: (sound: Sound) => void;
  traveller: Traveller;
  journey: Way;
  story: Lesson;
  stories: Lesson[];
  isFar: boolean;
  onArrive: (result: StopResult) => void;
  onMap: () => void;
  onNextChild: () => void;
}

/** One story: see it, answer questions about it, put it in order, and tell it to someone. */
function Stop(props: StopProps) {
  const { age, hear, story, stories, journey, traveller } = props;
  const [part, setPart] = useState<"story" | "questions" | "order" | "done">("story");
  const [page, setPage] = useState(0);
  const [answered, setAnswered] = useState<StopResult>({ stars: [], asked: [], missed: [] });
  const [isKnown] = useState(journey.stops[story.id] !== undefined);
  const [questions] = useState<QuizQuestion[]>(() => {
    const all = stories.flatMap((one) => one.questions);
    const { random } = Math;
    return journeyQuestions({ story: story.questions, all, journey, age, random });
  });
  const game = {
    age,
    hear,
    still: props.still,
    onAgain: props.onMap,
    onOther: props.onMap,
  };

  if (part === "story") {
    const { picture, words } = story.pages[page]!;
    const isLast = page === story.pages.length - 1;
    const turnTo = (to: number) => {
      stopSpeaking();
      hear("tick");
      setPage(to);
    };
    const ask = () => {
      stopSpeaking();
      setPart("questions");
    };
    return (
      <section className="journey-story">
        <p className="play-progress">
          {story.title} · {en.journey.page(page + 1, story.pages.length)}
        </p>
        <img src={pictureUrl(picture)} alt="" draggable={false} />
        <h1>{words[age]}</h1>
        <div className="journey-buttons">
          <Listen key={page} text={words[age]} />
          {page > 0 && (
            <button type="button" onClick={() => turnTo(page - 1)}>
              {en.journey.back}
            </button>
          )}
          <button
            type="button"
            className="play-main"
            onClick={() => (isLast ? ask() : turnTo(page + 1))}
          >
            {isLast ? en.journey.toQuestions : en.journey.on}
          </button>
          {isKnown && !isLast && (
            <button type="button" onClick={ask}>
              {en.journey.knowStory}
            </button>
          )}
        </div>
      </section>
    );
  }
  if (part === "questions") {
    return (
      <AskGame
        {...game}
        questions={questions}
        bubbles={false}
        onEnd={(result) => {
          setAnswered(result);
          setPart("order");
        }}
      />
    );
  }
  if (part === "order") {
    return (
      <Sorting
        {...game}
        // Children who read also build the verse.
        rounds={() => [
          ...sortingRounds([story], age, false).slice(0, 1),
          ...(age === "young" ? [] : sortingRounds([story], age, true)),
        ]}
        onEnd={({ stars }) => {
          const result = { ...answered, stars: [...answered.stars, ...stars] };
          setAnswered(result);
          hear("winner");
          props.onArrive(result);
          setPart("done");
        }}
      />
    );
  }
  return (
    <section className="play-result journey-done" data-testid="journey-done">
      <TravellerIcon name={traveller} />
      <h1>{en.journey.wellDone}</h1>
      <StarRow count={journeyStars(answered.stars)} />
      <p>{en.journey.tell}</p>
      <blockquote>{story.remember}</blockquote>
      <Listen text={`${en.journey.tell} ${story.remember}`} />
      {props.isFar && <p className="journey-rest">{en.journey.rest}</p>}
      <div>
        <button type="button" className="play-main" onClick={props.onNextChild}>
          {en.journey.nextChild}
        </button>
        {!props.isFar && (
          <button type="button" onClick={props.onMap}>
            {en.journey.toMap}
          </button>
        )}
      </div>
    </section>
  );
}
