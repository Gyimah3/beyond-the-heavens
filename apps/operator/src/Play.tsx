import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  flipCard,
  hideCards,
  orderBoard,
  pairsStars,
  pickPiece,
  playAlone,
  shuffle,
  startAlone,
  startOrder,
  startPairs,
} from "@bth/core";
import type {
  Age,
  AloneAction,
  AloneGame,
  Lesson,
  OrderGame,
  PairsGame,
  QuizQuestion,
  Stars,
} from "@bth/core";
import { en, optionLetter, pictureUrl } from "@bth/ui";
import { ActivityIcon } from "./ActivityIcon";
import { HoldButton } from "./HoldButton";
import { playSound } from "./sounds";
import type { Sound } from "./sounds";
import { speak, stopSpeaking } from "./speech";
import { useKeys } from "./useKeys";
import "./play.css";

export type PlaySide = "alone" | "games";

/** Something a child can answer questions about. */
export interface PlaySource {
  id: string;
  title: string;
  picture?: string;
  questions: QuizQuestion[];
}

type GameName = "quiz" | "bubbles" | "pairs" | "order" | "verse";
const games = ["bubbles", "pairs", "order", "verse"] as const;

interface PlayProps {
  /** What the child sees first. */
  side: PlaySide;
  age: Age;
  /** The stories of the app, with pictures and verses. */
  stories: Lesson[];
  sources: PlaySource[];
  sound: boolean;
  still: boolean;
  onLeave: () => void;
}

/** Questions in one game: enough to learn something, short enough to finish. */
const QUESTIONS = 8;
const ROUNDS = 4;
const pairsFor: Record<Age, number> = { young: 3, middle: 6, older: 8 };
/** So long two different cards stay open. */
const LOOK_TIME = 1100;

const random = () => Math.random();

/** A place for children to play and learn by themselves. Nothing here reaches the projector. */
export function Play(props: PlayProps) {
  const { sources, stories, age, sound, still } = props;
  const [side, setSide] = useState(props.side);
  const [playing, setPlaying] = useState<{ game: GameName; source?: PlaySource } | null>(null);
  const [round, setRound] = useState(0);
  // No key may change what the church sees while a child has the keyboard.
  useKeys((key) => key !== "Tab", true);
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
  const fits = ({ questions }: PlaySource) =>
    questions.some(({ ages, kind }) => ages.includes(age) && kind !== "order");

  return (
    <main className="play" data-still={still}>
      <div className="play-top">
        {playing ? (
          <button type="button" className="play-back" onClick={back}>
            {en.alone.otherGame}
          </button>
        ) : (
          <div className="play-sides">
            {(["alone", "games"] as const).map((one) => (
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
      {playing?.game === "pairs" && <Pairs key={round} {...shared} stories={stories} />}
      {(playing?.game === "order" || playing?.game === "verse") && (
        <Sorting key={round} {...shared} isVerse={playing.game === "verse"} stories={stories} />
      )}
    </main>
  );
}

/** Below a long question, the reason and the way on would come outside a small window. */
const bringIntoSight = (element: HTMLElement | null) =>
  element?.scrollIntoView({ block: "nearest" });

interface GameProps {
  age: Age;
  still: boolean;
  hear: (sound: Sound) => void;
  onAgain: () => void;
  onOther: () => void;
}

function Listen({ text }: { text: string }) {
  const [canSpeak, setCanSpeak] = useState(true);
  if (!canSpeak) return null;
  return (
    <button type="button" className="listen" onClick={() => setCanSpeak(speak(text))}>
      <span aria-hidden="true">♪</span> {en.alone.listen}
    </button>
  );
}

function StarRow({ count, most = 3 }: { count: number; most?: number }) {
  return (
    <span className="stars">
      <span className="only-heard">{en.alone.starsOf(count, most)}</span>
      {Array.from({ length: most }, (_, star) => (
        <i key={star} data-on={star < count} aria-hidden="true">
          ★
        </i>
      ))}
    </span>
  );
}

function Result(props: GameProps & { stars: number[] }) {
  const { stars, onAgain, onOther } = props;
  const sum = stars.reduce((total, one) => total + one, 0);
  const most = stars.length * 3;
  return (
    <section className="play-result" data-testid="play-result">
      <h1>{sum >= most * 0.8 ? en.alone.great : en.alone.good}</h1>
      <StarRow count={most === 0 ? 0 : Math.max(1, Math.round((sum / most) * 3))} />
      <p>{most === 0 ? en.alone.nothing : en.alone.starsOf(sum, most)}</p>
      <div>
        <button type="button" className="play-main" onClick={onAgain}>
          {en.playAgain}
        </button>
        <button type="button" onClick={onOther}>
          {en.alone.otherGame}
        </button>
      </div>
    </section>
  );
}

const Progress = ({ at, count }: { at: number; count: number }) => (
  <p className="play-progress">{en.questionOf(at + 1, count)}</p>
);

/** One question after the other: as a list of answers, or as bubbles to pop. */
function AskGame(props: GameProps & { questions: QuizQuestion[]; bubbles: boolean }) {
  const { age, hear, bubbles } = props;
  const [game, setGame] = useState<AloneGame>(() => {
    // Short answers fit in a bubble.
    const questions = bubbles
      ? props.questions.filter(({ kind }) => kind === "choice" || kind === "truth")
      : props.questions;
    return startAlone({ questions, age, most: QUESTIONS, random });
  });
  const play = (action: AloneAction) => {
    const next = playAlone(game, action);
    if (next === game) return;
    stopSpeaking();
    setGame(next);
    if (next.isOver) hear("winner");
    else if (next.isTold && !game.isTold) hear("right");
    else if (next.tried.length > game.tried.length) hear("wrong");
  };
  const round = game.rounds[game.at];
  if (game.isOver || !round) return <Result {...props} stars={game.stars} />;
  const { question } = round;
  const options = question.kind === "truth" ? en.trueOrFalse : round.options;
  const clues = question.kind === "clues" ? question.clues.slice(0, game.clues) : [];
  const heard = [question.ask, ...clues, ...options].join(". ");
  return (
    <section className="ask-game">
      <Progress at={game.at} count={game.rounds.length} />
      <h1>{question.ask}</h1>
      <Listen key={question.id} text={heard} />
      {question.kind === "picture" && (
        <div className="ask-picture">
          <img
            src={pictureUrl(question.picture)}
            alt=""
            draggable={false}
            style={
              game.isTold
                ? undefined
                : {
                    transformOrigin: `${question.spot.x}% ${question.spot.y}%`,
                    transform: `scale(${question.spot.zoom})`,
                  }
            }
          />
        </div>
      )}
      {clues.length > 0 && (
        <ol className="ask-clues">
          {clues.map((clue) => (
            <li key={clue}>{clue}</li>
          ))}
        </ol>
      )}
      <fieldset aria-label={en.whichAnswer} className={bubbles ? "bubbles" : "ask-options"}>
        {options.map((text, option) => {
          const isRight = game.isTold && option === round.answer;
          const isWrong = game.tried.includes(option);
          return (
            <button
              key={text}
              type="button"
              data-state={isRight ? "right" : isWrong ? "wrong" : "open"}
              disabled={isWrong || (game.isTold && !isRight)}
              style={{ "--late": `${option * -1.3}s` } as CSSProperties}
              onClick={() => play({ type: "answer", option })}
            >
              {!bubbles && <kbd aria-hidden="true">{optionLetter(option)}</kbd>}
              <span>{text}</span>
              {(isRight || isWrong) && (
                <i aria-label={en.answerState[isRight ? "right" : "wrong"]}>
                  {isRight ? "✓" : "✕"}
                </i>
              )}
            </button>
          );
        })}
      </fieldset>
      <output className="ask-told">
        {game.isTold ? (
          <>
            <StarRow count={game.stars.at(-1)!} />
            <p>
              {question.why} <small>{question.verse}</small>
            </p>
          </>
        ) : game.tried.length > 0 ? (
          <p>{en.alone.tryAgain}</p>
        ) : null}
      </output>
      {game.isTold && (
        <button
          ref={bringIntoSight}
          type="button"
          className="play-main"
          onClick={() => play({ type: "next" })}
        >
          {game.at === game.rounds.length - 1 ? en.alone.seeStars : en.nextQuestion}
        </button>
      )}
      {question.kind === "clues" && !game.isTold && game.clues < question.clues.length && (
        <button type="button" onClick={() => play({ type: "clue" })}>
          {en.nextClue}
        </button>
      )}
    </section>
  );
}

function Pairs(props: GameProps & { stories: Lesson[] }) {
  const { stories, age, hear } = props;
  const [game, setGame] = useState<PairsGame>(() => {
    const pictures = stories.map(({ picture }) => picture);
    return startPairs(shuffle(pictures, random).slice(0, pairsFor[age]), random);
  });
  const [isOver, setIsOver] = useState(false);
  const isWaiting = game.open.length === 2;
  useEffect(() => {
    if (!isWaiting) return undefined;
    const timer = setTimeout(() => setGame(hideCards), LOOK_TIME);
    return () => clearTimeout(timer);
  }, [isWaiting]);
  const isDone = game.found.length * 2 === game.cards.length;
  if (isOver || game.cards.length === 0) {
    return <Result {...props} stars={isDone ? [pairsStars(game)] : []} />;
  }
  const nameOf = (picture: string) => stories.find((one) => one.picture === picture)?.title ?? "";
  const flip = (card: number) => {
    const next = flipCard(game, card);
    if (next === game) return;
    setGame(next);
    if (next.found.length * 2 === next.cards.length) hear("winner");
    else if (next.found.length > game.found.length) hear("right");
    else hear("tick");
  };
  return (
    <section className="pairs-game">
      <h1>{isDone ? en.alone.allFound : en.alone.games.pairs.about}</h1>
      <div className="pairs" data-count={game.cards.length}>
        {game.cards.map((picture, card) => {
          const isFound = game.found.includes(picture);
          const isOpen = isFound || game.open.includes(card);
          return (
            <button
              key={card}
              type="button"
              data-open={isOpen}
              data-found={isFound}
              aria-label={en.alone.card(card + 1, isOpen ? nameOf(picture) : null)}
              onClick={() => flip(card)}
            >
              {isOpen && <img src={pictureUrl(picture)} alt="" draggable={false} />}
            </button>
          );
        })}
      </div>
      {isDone && (
        <button type="button" className="play-main" onClick={() => setIsOver(true)}>
          {en.alone.seeStars}
        </button>
      )}
    </section>
  );
}

interface SortingRound {
  title: string;
  about: string;
  wanted: string[];
  isPictures: boolean;
}

function sortingRounds(stories: Lesson[], age: Age, isVerse: boolean): SortingRound[] {
  const all = stories.flatMap((story): SortingRound[] => {
    if (isVerse) {
      const wanted = story.verse.text.split(/\s+/).filter(Boolean);
      return [
        { title: en.alone.buildVerse, about: story.verse.reference, wanted, isPictures: false },
      ];
    }
    if (age === "young") {
      // Children who cannot read yet put three pictures of the story in order.
      const last = story.pages.length - 1;
      const places = [0, Math.floor(last / 2), last];
      const wanted = [...new Set(places.map((place) => story.pages[place]?.picture ?? ""))];
      return [{ title: en.alone.whatFirst, about: story.title, wanted, isPictures: true }];
    }
    return story.questions.flatMap((question) =>
      question.kind === "order" && question.ages.includes(age)
        ? [{ title: question.ask, about: story.title, wanted: question.events, isPictures: false }]
        : [],
    );
  });
  return shuffle(all, random).slice(0, ROUNDS);
}

/** Tap what comes next: pictures or parts of a story, or the words of a verse. */
function Sorting(props: GameProps & { isVerse: boolean; stories: Lesson[] }) {
  const { stories, age, isVerse, hear } = props;
  const [rounds] = useState(() => sortingRounds(stories, age, isVerse));
  const [at, setAt] = useState(0);
  const [stars, setStars] = useState<Stars[]>([]);
  const [game, setGame] = useState<OrderGame>(() => startOrder(rounds[0]?.wanted ?? [], random));
  const round = rounds[at];
  if (!round) return <Result {...props} stars={stars} />;
  const board = orderBoard(game);
  const { isPictures } = round;
  const pick = (piece: number) => {
    const next = pickPiece(game, piece);
    if (next === game) return;
    setGame(next);
    if (orderBoard(next).isDone) hear("right");
    else hear(next.mistakes > game.mistakes ? "wrong" : "tick");
  };
  const goOn = () => {
    setStars([...stars, board.stars]);
    setAt(at + 1);
    const next = rounds[at + 1];
    if (next) setGame(startOrder(next.wanted, random));
    else hear("winner");
  };
  const piece = (text: string, number: number): ReactNode =>
    isPictures ? <img src={pictureUrl(text)} alt={en.alone.picture(number)} /> : text;
  return (
    <section className="sorting" data-verse={isVerse} data-pictures={isPictures}>
      <Progress at={at} count={rounds.length} />
      <h1>{round.title}</h1>
      <p>{round.about}</p>
      {!isPictures && (
        <Listen key={at} text={(isVerse ? round.wanted : game.pieces).join(isVerse ? " " : ". ")} />
      )}
      <ol className="sorted" aria-label={en.alone.yourOrder}>
        {round.wanted.map((_, place) => {
          const text = board.done[place];
          return (
            <li key={place} data-filled={text !== undefined}>
              {text === undefined ? (
                <span aria-hidden="true">{place + 1}</span>
              ) : (
                piece(text, place + 1)
              )}
            </li>
          );
        })}
      </ol>
      <fieldset aria-label={en.alone.tapNext} className="pieces">
        {game.pieces.map((text, index) => (
          <button
            key={index}
            type="button"
            data-missed={game.missed === index}
            disabled={game.picked.includes(index)}
            onClick={() => pick(index)}
          >
            {piece(text, index + 1)}
          </button>
        ))}
      </fieldset>
      <output className="ask-told">
        {board.isDone ? (
          <StarRow count={board.stars} />
        ) : game.missed !== null ? (
          <p>{en.alone.tryAgain}</p>
        ) : null}
      </output>
      {board.isDone && (
        <button type="button" className="play-main" onClick={goOn}>
          {at === rounds.length - 1 ? en.alone.seeStars : en.alone.nextOne}
        </button>
      )}
    </section>
  );
}
