import { useEffect, useRef, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  ages,
  childrenLook,
  currentSlide,
  lessonSteps,
  mostTeams,
  playQuiz,
  quizBoard,
  resumeQuiz,
  songSlides,
  startQuiz,
} from "@bth/core";
import type {
  Age,
  Deck,
  Lesson,
  LiveCommand,
  LiveState,
  QuizAction,
  QuizGame,
  Slide,
  Steps,
} from "@bth/core";
import type { ChildrenShelf, ChildrenWords, OperatorBridge } from "@bth/protocol";
import { en, optionLetter, pictureUrl, Screen } from "@bth/ui";
import { createBounceFilter } from "./shortcuts";
import { playSound } from "./sounds";
import type { Sound } from "./sounds";

const isBounce = createBounceFilter();

type Page =
  | { kind: "all" }
  | { kind: "steps"; steps: Steps; at: number }
  | { kind: "teams"; lesson: Lesson }
  /** The last game is now. The ones before it are for Undo. */
  | { kind: "quiz"; lesson: Lesson; games: QuizGame[] };

/** Kept by the app, so a class goes on where it was after a look at another part. */
export interface ChildrenState {
  page: Page;
  age: Age;
  teams: string[];
  speed: boolean;
  sound: boolean;
}

export const firstChildrenState: ChildrenState = {
  page: { kind: "all" },
  age: "middle",
  teams: [...en.teamNames.slice(0, 2)],
  speed: true,
  sound: true,
};

interface ChildrenProps {
  bridge: OperatorBridge;
  live: LiveState | null;
  /** What happens to the projector now, in words. */
  status: string;
  reaching: boolean;
  still: boolean;
  /** How this church names its classes. */
  profile: { id: string; children: ChildrenWords };
  state: ChildrenState;
  onState: Dispatch<SetStateAction<ChildrenState>>;
  send: (command: LiveCommand) => void;
  /** Black, Clear and Logo. */
  covers: ReactNode;
  onProblem: () => void;
}

/** Everything a teacher needs in class: stories, quizzes and songs. */
export function Children(props: ChildrenProps) {
  const { bridge, state, onState, onProblem } = props;
  const [shelf, setShelf] = useState<ChildrenShelf | null>(null);
  const failed = useRef(onProblem);
  useEffect(() => {
    bridge.getChildrenShelf().then(setShelf, () => failed.current());
  }, [bridge]);
  const goTo = (page: Page) => onState((before) => ({ ...before, page }));
  const { page, age } = state;
  const { id: church, children: names } = props.profile;

  if (page.kind === "steps") {
    return (
      <StepsPage
        {...props}
        steps={page.steps}
        at={page.at}
        onAt={(at) => goTo({ ...page, at })}
        onLeave={() => goTo({ kind: "all" })}
      />
    );
  }
  if (page.kind === "teams") {
    return (
      <TeamsPage
        {...{ state, onState }}
        lesson={page.lesson}
        onLeave={() => goTo({ kind: "all" })}
        onStart={() => {
          const { lesson } = page;
          const teams = state.teams.map((name, team) => name.trim() || en.teamNames[team]!);
          const { title, questions } = lesson;
          const { speed } = state;
          const game = startQuiz({ title, questions, teams, age, speed, random: Math.random });
          props.send({ type: "goLive", deck: quizDeck(lesson, game), index: 0 });
          if (state.sound) playSound("start");
          goTo({ kind: "quiz", lesson, games: [game] });
        }}
      />
    );
  }
  if (page.kind === "quiz") {
    return (
      <QuizPage
        {...props}
        lesson={page.lesson}
        games={page.games}
        onGames={(games) => goTo({ ...page, games })}
        onAgain={() => goTo({ kind: "teams", lesson: page.lesson })}
        onLeave={() => goTo({ kind: "all" })}
      />
    );
  }

  const openSong = (id: string) => {
    bridge.getSong(id).then((song) => {
      if (!song) return onProblem();
      const slides = songSlides(song, { look: childrenLook, lines: 4 });
      const deck = { itemId: song.id, kind: "song", title: song.title, slides };
      goTo({ kind: "steps", steps: { deck, notes: [] }, at: 0 });
    }, onProblem);
  };

  return (
    <main className="children">
      <div className="children-all">
        <fieldset className="choice ages">
          <legend>{names.group}</legend>
          {ages.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={age === one}
              onClick={() => onState((before) => ({ ...before, age: one, speed: one !== "young" }))}
            >
              {names.ages[one] && <small>{names.ages[one]}</small>}
              {en.ages[one]}
            </button>
          ))}
        </fieldset>
        <div className="children-shelf">
          <section aria-label={en.lessons} className="lesson-cards">
            {shelf?.lessons.map((lesson) => (
              <article
                key={lesson.id}
                className="lesson-card"
                aria-labelledby={`lesson-${lesson.id}`}
              >
                <img src={pictureUrl(lesson.picture)} alt="" loading="lazy" />
                <div>
                  <h2 id={`lesson-${lesson.id}`}>{lesson.title}</h2>
                  <p>{lesson.remember}</p>
                  <small>{lesson.passage}</small>
                  <div>
                    <button
                      type="button"
                      className="main"
                      onClick={() => {
                        const steps = lessonSteps(lesson, age, en.lessonWords, church);
                        goTo({ kind: "steps", steps, at: 0 });
                      }}
                    >
                      {en.tellStory}
                    </button>
                    <button type="button" onClick={() => goTo({ kind: "teams", lesson })}>
                      {en.playQuiz}
                    </button>
                  </div>
                </div>
              </article>
            ))}
            <small>{en.pictureCredit}</small>
          </section>
          <section className="children-songs">
            <h2>{en.childrenSongs}</h2>
            <ul>
              {shelf?.songs.map(({ id, title, line }) => (
                <li key={id}>
                  <button type="button" onClick={() => openSong(id)}>
                    <b>{title}</b>
                    <small>{line}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </main>
  );
}

/** What the class sees now, with gold around it once it is on the projector. */
function ClassScreen(
  props: Pick<ChildrenProps, "live" | "status" | "reaching" | "still"> & {
    slide: Slide | null;
    isLive: boolean;
  },
) {
  const { live, status, reaching, still, slide, isLive } = props;
  return (
    <figure data-testid="class-screen" className="live" data-reaching={isLive && reaching}>
      <figcaption>
        <strong>{isLive ? en.classSees : en.onlyYouSee}</strong>
        <output>{isLive ? status : en.notShownYet}</output>
      </figcaption>
      <div className="frame">
        {isLive && live ? (
          <Screen
            slide={currentSlide(live)}
            cover={live.cover}
            textHidden={live.textHidden}
            logo={live.logo}
            still={still}
          />
        ) : (
          <Screen slide={slide} still={still} noFade />
        )}
      </div>
    </figure>
  );
}

interface StepsPageProps extends ChildrenProps {
  steps: Steps;
  at: number;
  onAt: (at: number) => void;
  onLeave: () => void;
}

/** A story or a song, one screen after the other. */
function StepsPage(props: StepsPageProps) {
  const { live, send, onAt, onLeave } = props;
  const { deck, notes } = props.steps;
  const isLive =
    live?.deck?.itemId === deck.itemId && live.deck.slides[0]?.id === deck.slides[0]?.id;
  const at = isLive ? live.index : props.at;
  const slide = deck.slides[at] ?? null;
  const note = notes[at];
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const strip = list.current;
    const step = strip?.children[at];
    if (!strip || !(step instanceof HTMLElement)) return;
    // scrollIntoView would also move the page around it.
    strip.scrollLeft = step.offsetLeft - (strip.clientWidth - step.offsetWidth) / 2;
  }, [at]);
  const show = (to: number) => {
    if (to < 0 || to >= deck.slides.length) return;
    onAt(to);
    if (isLive) send({ type: "goLive", deck, index: to });
  };
  const start = () => send({ type: "goLive", deck, index: at });
  useKeys((key) => {
    // While it is live, the usual keys of the app move it.
    if (isLive) return false;
    if (key === "Enter") start();
    else if (key === "ArrowRight" || key === " ") show(at + 1);
    else if (key === "ArrowLeft") show(at - 1);
    else return false;
    return true;
  });

  return (
    <>
      <main className="children class">
        <section className="teacher">
          <button type="button" className="quiet back" onClick={onLeave}>
            {en.allLessons}
          </button>
          <h2>{deck.title}</h2>
          {note && (
            <>
              <h3>{en.forTeacher}</h3>
              {note.split("\n").map((line) => (
                <p key={line}>{line}</p>
              ))}
            </>
          )}
        </section>
        <section className="class-stage">
          <ClassScreen {...props} {...{ slide, isLive }} />
          <ol className="strip" ref={list} aria-label={en.steps}>
            {deck.slides.map((one, index) => (
              <li key={one.id}>
                <button type="button" aria-pressed={index === at} onClick={() => show(index)}>
                  <i className="spoken">{en.step(index + 1, deck.slides.length)}</i>
                  <span className="thumbnail" aria-hidden="true">
                    <Screen slide={one} still />
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer>
        <div>
          <button type="button" disabled={at === 0} onClick={() => show(at - 1)}>
            {en.previous}
          </button>
          {isLive ? (
            <button
              type="button"
              className="go"
              disabled={at === deck.slides.length - 1}
              onClick={() => show(at + 1)}
            >
              {en.next}
            </button>
          ) : (
            <>
              <button type="button" className="go" onClick={start}>
                {en.showToClass}
              </button>
              <button
                type="button"
                disabled={at === deck.slides.length - 1}
                onClick={() => show(at + 1)}
              >
                {en.next}
              </button>
            </>
          )}
        </div>
        {props.covers}
      </footer>
    </>
  );
}

interface TeamsPageProps extends Pick<ChildrenProps, "state" | "onState"> {
  lesson: Lesson;
  onStart: () => void;
  onLeave: () => void;
}

function TeamsPage({ lesson, state, onState, onStart, onLeave }: TeamsPageProps) {
  const { teams, speed, sound, age } = state;
  const count = lesson.questions.filter((question) => question.ages.includes(age)).length;
  const setTeams = (next: string[]) => onState((before) => ({ ...before, teams: next }));
  return (
    <main className="children">
      <form
        className="teams"
        onSubmit={(event) => {
          event.preventDefault();
          onStart();
        }}
      >
        <button type="button" className="quiet back" onClick={onLeave}>
          {en.allLessons}
        </button>
        <h2>{en.whoPlays}</h2>
        <p>{en.quizAbout(count, en.ages[age])}</p>
        {teams.map((name, team) => (
          <div key={team} className="team-name" data-team={team}>
            <input
              type="text"
              maxLength={24}
              aria-label={en.nameOfTeam(team + 1)}
              placeholder={en.teamNames[team]}
              value={name}
              onChange={(event) => setTeams(teams.with(team, event.target.value))}
            />
            {teams.length > 1 && (
              <button
                type="button"
                aria-label={en.removeTeam(team + 1)}
                onClick={() => setTeams(teams.toSpliced(team, 1))}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {teams.length < mostTeams && (
          <button
            type="button"
            onClick={() =>
              setTeams([...teams, en.teamNames.find((name) => !teams.includes(name))!])
            }
          >
            {en.addTeam}
          </button>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={speed}
            onChange={() => onState((before) => ({ ...before, speed: !speed }))}
          />
          {en.speedPoints}
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={sound}
            onChange={() => onState((before) => ({ ...before, sound: !sound }))}
          />
          {en.quizSounds}
        </label>
        <div className="actions">
          <button type="submit" className="main">
            {en.startQuiz}
          </button>
          <button type="button" onClick={() => playSound("right")}>
            {en.trySound}
          </button>
        </div>
      </form>
    </main>
  );
}

const quizItemId = (lesson: Lesson) => `quiz:${lesson.id}`;

function quizDeck(lesson: Lesson, game: QuizGame): Deck {
  const board = quizBoard(game);
  const slide: Slide = { id: `quiz-${board.number}`, text: "", look: childrenLook, board };
  return { itemId: quizItemId(lesson), kind: "quiz", title: lesson.title, slides: [slide] };
}

/** The sound that belongs to what just happened. */
function soundFor(before: QuizGame, after: QuizGame): Sound | null {
  if (after.phase === "over") return "winner";
  if (after.phase === "answering") return "hand";
  if (after.phase === "told") {
    if (after.won) return "right";
    return before.phase === "asking" ? "timeUp" : "wrong";
  }
  return after.out.length > before.out.length ? "wrong" : null;
}

interface QuizPageProps extends ChildrenProps {
  lesson: Lesson;
  games: QuizGame[];
  onGames: (games: QuizGame[]) => void;
  onAgain: () => void;
  onLeave: () => void;
}

/** The teacher plays the game master: taps the team that is first, then its answer. */
function QuizPage(props: QuizPageProps) {
  const { live, send, lesson, games, onGames, state, onState } = props;
  const game = games.at(-1)!;
  const { phase, teams, out, tried } = game;
  const round = game.rounds[game.at];
  const question = round?.question;
  const isLive = live?.deck?.itemId === quizItemId(lesson);
  const board = quizBoard(game);
  const [slide] = quizDeck(lesson, game).slides;

  const show = (next: QuizGame, isAsked: boolean) => {
    const deck = quizDeck(lesson, next);
    // Only a person may take the place of something else that is live. The clock may not.
    if (isLive) send({ type: "update", deck });
    else if (isAsked) send({ type: "goLive", deck, index: 0 });
  };
  const play = (action: QuizAction) => {
    const next = playQuiz(game, action);
    if (next === game) return;
    onGames([...games, next]);
    show(next, action.type !== "timeUp");
    const sound = soundFor(game, next);
    if (sound && state.sound) playSound(sound);
  };
  const undo = () => {
    if (games.length < 2) return;
    const before = resumeQuiz(games.at(-2)!, Date.now());
    onGames([...games.slice(0, -2), before]);
    show(before, true);
  };

  const latest = useRef({ play, sound: state.sound });
  useEffect(() => {
    latest.current = { play, sound: state.sound };
  });
  const { endsAt } = game;
  useEffect(() => {
    if (endsAt === null) return undefined;
    const rest = endsAt - Date.now();
    const ticks = [1, 2, 3, 4, 5]
      .map((second) => rest - second * 1000)
      .filter((at) => at >= 0)
      .map((at) => setTimeout(() => latest.current.sound && playSound("tick"), at));
    const end = setTimeout(() => latest.current.play({ type: "timeUp" }), Math.max(rest, 0));
    return () => {
      for (const timer of [...ticks, end]) clearTimeout(timer);
    };
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- `latest` never changes place
  }, [endsAt]);

  const isLast = game.at === game.rounds.length - 1;
  const isJudged = question?.kind === "order";
  const answer = (option: number) => play({ type: "answer", option, now: Date.now() });
  const main =
    phase === "start"
      ? { label: en.firstQuestion, run: () => play({ type: "next" }) }
      : phase === "reading"
        ? { label: en.startClock, run: () => play({ type: "clock", now: Date.now() }) }
        : phase === "told"
          ? { label: isLast ? en.showWinner : en.nextQuestion, run: () => play({ type: "next" }) }
          : phase === "over"
            ? { label: en.endQuiz, run: props.onLeave }
            : null;
  useKeys((key) => {
    const letter = "abcd".indexOf(key.toLowerCase());
    if (key === "Enter" || key === " " || key === "ArrowRight" || key === "PageDown") main?.run();
    else if (/^[1-4]$/.test(key)) play({ type: "team", team: Number(key) - 1, now: Date.now() });
    // Also outside its moment, or a late B for an answer would make the screen black.
    else if (letter >= 0) {
      if (letter < board.options.length) answer(letter);
    } else return key === "ArrowLeft" || key === "PageUp";
    return true;
  }, true);

  const options = question?.kind === "truth" ? en.trueOrFalse : (round?.options ?? []);
  return (
    <>
      <main className="children class">
        <section className="teacher quiz-desk">
          <div className="desk-top">
            <button type="button" className="quiet back" onClick={props.onLeave}>
              {en.allLessons}
            </button>
            <button type="button" className="quiet" disabled={games.length < 2} onClick={undo}>
              {en.undo}
            </button>
          </div>
          {phase === "start" && <p>{en.howToPlay}</p>}
          {question && phase !== "over" && (
            <>
              <h2>{question.ask}</h2>
              {(phase === "reading" || phase === "asking") && (
                <p>{phase === "reading" ? en.readAloud : en.tapFirstTeam}</p>
              )}
            </>
          )}
          {phase === "asking" && (
            <fieldset aria-label={en.whichTeam} className="desk-teams">
              {teams.map(({ name }, team) => (
                <button
                  key={team}
                  type="button"
                  data-team={team}
                  disabled={out.includes(team)}
                  onClick={() => play({ type: "team", team, now: Date.now() })}
                >
                  <kbd aria-hidden="true">{team + 1}</kbd>
                  {name}
                </button>
              ))}
              <button type="button" onClick={() => play({ type: "timeUp" })}>
                {en.nobodyKnows}
              </button>
            </fieldset>
          )}
          {question?.kind === "clues" && (phase === "reading" || phase === "asking") && (
            <button
              type="button"
              disabled={game.clues >= question.clues.length}
              onClick={() => play({ type: "clue" })}
            >
              {en.nextClue}
            </button>
          )}
          {phase === "answering" && (
            <>
              <p>{en.answers(teams[game.answering!]!.name)}</p>
              <fieldset aria-label={en.whichAnswer} className="desk-answers">
                {isJudged
                  ? [true, false].map((isRight) => (
                      <button
                        key={`${isRight}`}
                        type="button"
                        data-right={isRight}
                        onClick={() => play({ type: "judge", isRight, now: Date.now() })}
                      >
                        {isRight ? en.rightOrder : en.wrongOrder}
                      </button>
                    ))
                  : options.map((text, option) => (
                      <button
                        key={text}
                        type="button"
                        data-right={option === round?.answer}
                        disabled={tried.includes(option)}
                        onClick={() => answer(option)}
                      >
                        <kbd aria-hidden="true">{optionLetter(option)}</kbd>
                        {text}
                      </button>
                    ))}
              </fieldset>
              <button
                type="button"
                className="quiet"
                onClick={() => play({ type: "notThisTeam", now: Date.now() })}
              >
                {en.notThisTeam}
              </button>
            </>
          )}
          {question && round && phase !== "over" && (
            <p className="secret">
              <b>{en.rightAnswer}</b>{" "}
              {question.kind === "order"
                ? question.events
                    .map((event) => optionLetter(round.options.indexOf(event)))
                    .join(" → ")
                : options[round.answer]}
              <br />
              {question.why} <small>{question.verse}</small>
            </p>
          )}
          {phase === "over" && (
            <button type="button" onClick={props.onAgain}>
              {en.playAgain}
            </button>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={state.sound}
              onChange={() => onState((before) => ({ ...before, sound: !before.sound }))}
            />
            {en.quizSounds}
          </label>
        </section>
        <section className="class-stage">
          <ClassScreen {...props} slide={slide!} isLive={isLive} />
        </section>
      </main>
      <footer className="quiz-footer">
        <div>
          <button type="button" className="go" disabled={!main} onClick={main?.run}>
            {main?.label ?? en.waiting}
          </button>
        </div>
        {props.covers}
      </footer>
    </>
  );
}

/**
 * Keys of this page come before those of the app. `run` tells whether it used the key.
 * With `takesAll`, the app gets no extra presses either, as a held key or a worn clicker sends.
 */
function useKeys(run: (key: string) => boolean, takesAll = false) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest("input, textarea, select")) return;
      if (target?.closest("button") && (event.key === "Enter" || event.key === " ")) return;
      const isExtra = event.repeat || isBounce(event.key, event.timeStamp);
      if (isExtra ? !takesAll : !latest.current(event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [takesAll]);
}
