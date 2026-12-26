import { useEffect, useRef, useState } from "react";
import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  ages,
  childrenLook,
  copyOwnLesson,
  currentSlide,
  isSameDeck,
  lessonSteps,
  newOwnLesson,
  ownLessonOf,
  ownLessonSteps,
  picturesOf,
  fittingQuestions,
  isRun,
  mayAnswer,
  mostTeams,
  playQuiz,
  quizTime,
  readyQuestions,
  quizBoard,
  resumeQuiz,
  shuffle,
  songSlides,
  startQuiz,
} from "@bth/core";
import type {
  Age,
  BibleInfo,
  Deck,
  Journeys,
  Lesson,
  LiveCommand,
  LiveState,
  OwnLesson,
  Picture,
  QuizAction,
  QuizGame,
  Slide,
  Steps,
} from "@bth/core";
import type { ChildrenShelf, ChildrenWords, OperatorBridge } from "@bth/protocol";
import { en, optionMark, pictureUrl, Screen } from "@bth/ui";
import { LessonEditor } from "./LessonEditor";
import type { EditorPlace } from "./LessonEditor";
import type { KeepPicture } from "./lessonMedia";
import { LessonTemplates } from "./LessonTemplates";
import type { MediaSources } from "./MediaPicker";
import { OurLessonCard } from "./OurLessonCard";
import { isWarning } from "./liveStatus";
import { PlayControls } from "./PlayControls";
import { playSound } from "./sounds";
import type { Sound } from "./sounds";
import { Strip } from "./Strip";
import { ActivityIcon } from "./ActivityIcon";
import { Play } from "./Play";
import type { PlaySide, PlaySource } from "./Play";
import { useKeys } from "./useKeys";
import type { OurLessons } from "./useOwnLessons";

/** What a quiz needs of a lesson. */
type QuizSource = Pick<Lesson, "id" | "title" | "questions">;

type Page =
  | { kind: "all" }
  | { kind: "templates" }
  | { kind: "edit"; id: string; place: EditorPlace }
  | { kind: "steps"; steps: Steps; at: number; back: Page }
  | { kind: "teams"; lesson: QuizSource; back: Page }
  /** A child plays alone, and the rest of the app is out of reach. */
  | { kind: "play"; side: PlaySide }
  /** The last game is now. The ones before it are for Undo. */
  | { kind: "quiz"; lesson: QuizSource; games: QuizGame[]; back: Page };

const firstPlace: EditorPlace = { tab: "pages", page: 0, question: 0 };

/** A mixed quiz takes about as long as the quiz of one story. */
const MIXED_QUESTIONS = 10;
const LEAST_SECONDS = 5;
const MOST_SECONDS = 300;

const secondsOf = ({ seconds, age }: ChildrenState) => seconds[age] ?? quizTime[age] / 1000;

const nextId = () => crypto.randomUUID();

/** Kept by the app, so a class goes on where it was after a look at another part. */
export interface ChildrenState {
  page: Page;
  age: Age;
  /** Which of the things to do is open on the first page. */
  shelf: "stories" | "teams" | "songs";
  /** Teams against each other, or everybody together. */
  way: "teams" | "run" | "trip";
  teams: string[];
  /** Seconds for each question, once the teacher chose another time. */
  seconds: Partial<Record<Age, number>>;
  speed: boolean;
  sound: boolean;
}

export const firstChildrenState: ChildrenState = {
  page: { kind: "all" },
  age: "middle",
  shelf: "stories",
  seconds: {},
  way: "teams",
  teams: [...en.teamNames.slice(0, 2)],
  speed: true,
  sound: true,
};

interface ChildrenProps {
  bridge: OperatorBridge;
  ours: OurLessons;
  /** Pictures and videos that the church added, and the ones of the app. */
  pictures: Picture[];
  onKeepPicture: KeepPicture;
  bibles: BibleInfo[];
  bible: string;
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
  onNotice: (notice: { text: string; undo?: () => void } | null) => void;
  onProblem: () => void;
}

/** Everything a teacher needs in class: stories, quizzes and songs. */
export function Children(props: ChildrenProps) {
  const { bridge, state, onState, onNotice, onProblem, ours } = props;
  const [shelf, setShelf] = useState<ChildrenShelf | null>(null);
  const failed = useRef(onProblem);
  useEffect(() => {
    bridge.getChildrenShelf().then(setShelf, () => failed.current());
  }, [bridge]);
  const [journeys, setJourneys] = useState<Journeys | null>(null);
  useEffect(() => {
    bridge.getJourneys().then(setJourneys, () => failed.current());
  }, [bridge]);
  const goTo = (page: Page) => onState((before) => ({ ...before, page }));
  const { page, age } = state;
  const { id: church, children: names } = props.profile;

  const all: Page = { kind: "all" };
  const setAge = (one: Age) =>
    onState((before) => ({ ...before, age: one, speed: one !== "young" }));
  const edit = (id: string, place = firstPlace) => {
    // The one before it belongs to another page.
    onNotice(null);
    goTo({ kind: "edit", id, place });
  };
  const tell = (lesson: OwnLesson, back: Page) =>
    goTo({ kind: "steps", steps: ownLessonSteps(lesson, age), at: 0, back });
  const play = ({ id, title, questions }: OwnLesson, back: Page) =>
    goTo({ kind: "teams", lesson: { id, title, questions: readyQuestions(questions) }, back });
  const copyOwn = (lesson: OwnLesson) => {
    const title = lesson.title.trim() === "" ? "" : en.copyName(lesson.title).slice(0, 80);
    const copy = copyOwnLesson(lesson, title, nextId);
    ours.add(copy, false);
    edit(copy.id);
  };
  const deleteOwn = (lesson: OwnLesson) => {
    ours.remove(lesson.id).then(() => {
      const undo = () => {
        ours.restore(lesson).then(() => onNotice(null), onProblem);
      };
      onNotice({ text: en.wasDeleted(lesson.title.trim() || en.unnamedLesson), undo });
    }, onProblem);
  };

  // Every quiz of the app and of this church, for one team quiz or one child.
  const sources: PlaySource[] = [
    ...ours.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title.trim() || en.unnamedLesson,
      questions: readyQuestions(lesson.questions),
      ...(picturesOf(lesson)[0] && { picture: picturesOf(lesson)[0] }),
    })),
    ...(shelf?.lessons ?? []),
  ].filter(({ questions }) => questions.some((question) => question.ages.includes(age)));

  if (page.kind === "play" && shelf) {
    return (
      <Play
        side={page.side}
        {...{ age, sources }}
        stories={shelf.lessons}
        journeys={journeys}
        onJourneys={(next) => {
          setJourneys(next);
          bridge.saveJourneys(next).catch(onProblem);
        }}
        sound={state.sound}
        still={props.still}
        onLeave={() => goTo(all)}
      />
    );
  }
  if (page.kind === "templates") {
    return (
      <LessonTemplates
        ready={shelf?.lessons ?? []}
        own={ours.lessons}
        onTemplate={(template) => {
          const made = newOwnLesson({
            template,
            guides: en.lessonGuides,
            church: names.pages,
            nextId,
          });
          ours.add(made, true);
          const isQuiz = template.pages.length === 0;
          edit(made.id, isQuiz ? { tab: "quiz", page: 0, question: null } : firstPlace);
        }}
        onCopyReady={(lesson) => {
          const { title } = lesson;
          const copy = ownLessonOf(lesson, { title, words: en.lessonWords, church, nextId });
          ours.add(copy, false);
          edit(copy.id);
        }}
        onCopyOwn={copyOwn}
        onLeave={() => goTo(all)}
      />
    );
  }
  const edited = page.kind === "edit" && ours.lessons.find(({ id }) => id === page.id);
  if (page.kind === "edit" && edited) {
    return (
      <LessonEditor
        {...{ bridge, names, age, onNotice }}
        // Another lesson starts without the messages of this one.
        key={edited.id}
        bibles={props.bibles}
        bible={props.bible}
        sources={mediaSources(shelf, ours.lessons, props.pictures, props.onKeepPicture)}
        lesson={edited}
        isSaved={ours.isSaved}
        onAge={setAge}
        place={page.place}
        onPlace={(place) => goTo({ ...page, place })}
        onChange={(how) => ours.change(edited.id, how)}
        onTell={() => tell(edited, page)}
        onPlay={() => play(edited, page)}
        onLeave={() => {
          ours.leave(edited.id);
          goTo(all);
        }}
        still={props.still}
        covers={props.covers}
      />
    );
  }

  if (page.kind === "steps") {
    return (
      <StepsPage
        {...props}
        steps={page.steps}
        at={page.at}
        backTo={page.back.kind === "edit" ? en.backToEditing : en.allLessons}
        onAt={(at) => goTo({ ...page, at })}
        onLeave={() => goTo(page.back)}
      />
    );
  }
  if (page.kind === "teams") {
    return (
      <TeamsPage
        {...{ state, onState }}
        lesson={page.lesson}
        backTo={page.back.kind === "edit" ? en.backToEditing : en.allLessons}
        onLeave={() => goTo(page.back)}
        onStart={() => {
          const { lesson } = page;
          const teams =
            state.way === "teams"
              ? state.teams.map((name, team) => name.trim() || en.teamNames[team]!)
              : [];
          const road = state.way === "trip";
          const { title, questions } = lesson;
          const { speed } = state;
          const time = secondsOf(state) * 1000;
          const { random } = Math;
          const game = startQuiz({ title, questions, teams, road, age, speed, time, random });
          props.send({ type: "goLive", deck: quizDeck(lesson, game), index: 0 });
          if (state.sound) playSound("start");
          goTo({ ...page, kind: "quiz", games: [game] });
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
        backTo={page.back.kind === "edit" ? en.backToEditing : en.allLessons}
        onGames={(games) => goTo({ ...page, games })}
        onAgain={() => goTo({ kind: "teams", lesson: page.lesson, back: page.back })}
        onLeave={() => goTo(page.back)}
      />
    );
  }

  const openSong = (id: string) => {
    bridge.getSong(id).then((song) => {
      if (!song) return onProblem();
      const slides = songSlides(song, { look: childrenLook, lines: 4 });
      const deck = { itemId: song.id, kind: "song", title: song.title, slides };
      goTo({ kind: "steps", steps: { deck, notes: [] }, at: 0, back: all });
    }, onProblem);
  };

  const playMixed = () => {
    const fitting = sources
      .flatMap((source) => source.questions)
      .filter((question) => question.ages.includes(age));
    const questions = shuffle(fitting, Math.random).slice(0, MIXED_QUESTIONS);
    const lesson = { id: "mixed", title: en.allStories, questions };
    goTo({ kind: "teams", lesson, back: all });
  };

  return (
    <main className="children">
      <div className="children-all">
        <fieldset className="choice ages">
          <legend>{names.group}</legend>
          {ages.map((one) => (
            <button key={one} type="button" aria-pressed={age === one} onClick={() => setAge(one)}>
              {names.ages[one] && <small>{names.ages[one]}</small>}
              {en.ages[one]}
            </button>
          ))}
        </fieldset>
        <section aria-label={en.whatToDo} className="activities">
          {(["stories", "teams", "alone", "games", "songs"] as const).map((name) => (
            <button
              key={name}
              type="button"
              data-activity={name}
              {...(name !== "alone" &&
                name !== "games" && { "aria-pressed": state.shelf === name })}
              onClick={() => {
                if (name === "alone" || name === "games") {
                  goTo({ kind: "play", side: name === "alone" ? "journey" : "games" });
                } else onState((before) => ({ ...before, shelf: name }));
              }}
            >
              <ActivityIcon name={name} />
              <b>{en.activities[name].name}</b>
              <span>{en.activities[name].about}</span>
            </button>
          ))}
        </section>
        {state.shelf === "stories" && (
          <div className="lesson-shelves">
            <section className="lesson-cards">
              <header>
                <h2>{ours.lessons.length > 0 ? en.ourLessons : en.makeYourOwn}</h2>
                <p>{en.makeLessonAbout}</p>
                <button type="button" className="main" onClick={() => goTo({ kind: "templates" })}>
                  {en.makeLesson}
                </button>
              </header>
              {ours.lessons.map((lesson) => (
                <OurLessonCard
                  key={lesson.id}
                  {...{ lesson, age }}
                  onTell={() => tell(lesson, all)}
                  onPlay={() => play(lesson, all)}
                  onChange={() => edit(lesson.id)}
                  onCopy={() => copyOwn(lesson)}
                  onDelete={() => deleteOwn(lesson)}
                />
              ))}
            </section>
            <section aria-label={en.lessons} className="lesson-cards">
              <header>
                <h2>{en.readyLessons}</h2>
              </header>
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
                          goTo({ kind: "steps", steps, at: 0, back: all });
                        }}
                      >
                        {en.tellStory}
                      </button>
                      <button
                        type="button"
                        onClick={() => goTo({ kind: "teams", lesson, back: all })}
                      >
                        {en.playQuiz}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              <small>{en.pictureCredit}</small>
            </section>
          </div>
        )}
        {state.shelf === "teams" && (
          <section className="quiz-shelf">
            <h2>{en.whichQuiz}</h2>
            <div>
              <button type="button" className="mixed-quiz" onClick={playMixed}>
                <ActivityIcon name="teams" />
                <b>{en.allStories}</b>
                <small>{en.mixedQuiz}</small>
              </button>
              {sources.map((lesson) => (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => goTo({ kind: "teams", lesson, back: all })}
                >
                  {lesson.picture ? (
                    <img src={pictureUrl(lesson.picture)} alt="" loading="lazy" />
                  ) : (
                    <ActivityIcon name="teams" />
                  )}
                  <b>{lesson.title}</b>
                </button>
              ))}
            </div>
          </section>
        )}
        {state.shelf === "songs" && (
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
        )}
      </div>
    </main>
  );
}

/** Every picture that a teacher can choose without looking for a file. */
function mediaSources(
  shelf: ChildrenShelf | null,
  own: OwnLesson[],
  pictures: Picture[],
  keep: KeepPicture,
): MediaSources {
  const used = own.flatMap((lesson) =>
    picturesOf(lesson)
      .filter((id) => !id.startsWith("lesson:"))
      .map((id, index) => ({
        id,
        name: en.biblePicture(lesson.title.trim() || en.unnamedLesson, index + 1),
      })),
  );
  const church = new Map([...used, ...pictures].map(({ id, name }) => [id, { id, name }]));
  return { ready: shelf?.lessons ?? [], church: [...church.values()], keep };
}

/** What the class sees now, with gold around it once it is on the projector. */
function ClassScreen(
  props: Pick<ChildrenProps, "live" | "status" | "reaching" | "still"> & {
    slide: Slide | null;
    isLive: boolean;
    onMissing?: () => void;
  },
) {
  const { live, status, reaching, still, slide, isLive, onMissing } = props;
  return (
    <figure data-testid="class-screen" className="live" data-reaching={isLive && reaching}>
      <figcaption>
        <strong>{isLive ? en.classSees : en.onlyYouSee}</strong>
        <output data-warning={isLive && isWarning(status)}>
          {isLive ? status : en.notShownYet}
        </output>
      </figcaption>
      <div className="frame">
        {isLive && live ? (
          <Screen
            slide={currentSlide(live)}
            cover={live.cover}
            textHidden={live.textHidden}
            logo={live.logo}
            playing={live.playing}
            still={still}
            {...(onMissing && { onMissing })}
          />
        ) : (
          <Screen slide={slide} still={still} noFade {...(onMissing && { onMissing })} />
        )}
      </div>
    </figure>
  );
}

interface StepsPageProps extends ChildrenProps {
  steps: Steps;
  at: number;
  /** What the way back is called. */
  backTo: string;
  onAt: (at: number) => void;
  onLeave: () => void;
}

/** A story or a song, one screen after the other. */
function StepsPage(props: StepsPageProps) {
  const { live, send, onAt, onLeave } = props;
  const { deck, notes } = props.steps;
  // A lesson that was changed meanwhile is another one, until the teacher shows it again.
  const isLive = isSameDeck(live?.deck ?? null, deck);
  const at = isLive && live ? live.index : props.at;
  const slide = deck.slides[at] ?? null;
  const note = notes[at];
  const media = slide?.video ?? slide?.sound;
  const isPlaying = live?.playing != null;
  const [lost, setLost] = useState<string[]>([]);
  // Whoever goes to another page has no button left to stop it.
  const leaving = useRef(() => undefined as void);
  useEffect(() => {
    leaving.current = () => isPlaying && send({ type: "stop" });
  });
  useEffect(() => () => leaving.current(), []);
  const show = (to: number) => {
    if (to < 0 || to >= deck.slides.length) return;
    onAt(to);
    if (isLive) send({ type: "goLive", deck, index: to });
  };
  const start = () => send({ type: "goLive", deck, index: at });
  useKeys((key) => {
    if (key.toLowerCase() === "p" && media && live && isLive && props.reaching) {
      send({ type: live.playing?.since ? "pause" : "play", now: Date.now() });
      return true;
    }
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
            {props.backTo}
          </button>
          <h2>{deck.title.trim() || en.unnamedLesson}</h2>
          {slide?.image && lost.includes(slide.image) && <p role="alert">{en.mediaMissing}</p>}
          {slide?.video && lost.includes(slide.video) && <p role="alert">{en.mediaMissing}</p>}
          {slide && media && (
            <PlayControls
              key={slide.id}
              reaching={props.reaching}
              {...{ slide, live, isLive, send }}
            />
          )}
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
          <ClassScreen
            {...props}
            {...{ slide, isLive }}
            onMissing={() => {
              const gone = slide?.image ?? slide?.video;
              if (gone) setLost((before) => [...before, gone]);
            }}
          />
          <Strip
            label={en.steps}
            at={at}
            onSelect={show}
            items={deck.slides.map((one) => ({ id: one.id, slide: one }))}
          />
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
  lesson: QuizSource;
  backTo: string;
  onStart: () => void;
  onLeave: () => void;
}

function TeamsPage({ lesson, backTo, state, onState, onStart, onLeave }: TeamsPageProps) {
  const { teams, speed, sound, age, way } = state;
  const hasTeams = way === "teams";
  const count = fittingQuestions(lesson.questions, age, way === "run").length;
  const seconds = secondsOf(state);
  /** What stands in the box while it is being typed, such as nothing at all. */
  const [typed, setTyped] = useState<string | null>(null);
  const keepSeconds = (next: number) =>
    onState((before) => ({ ...before, seconds: { ...before.seconds, [age]: Math.round(next) } }));
  const setSeconds = (next: number) => {
    setTyped(null);
    keepSeconds(Math.min(Math.max(next, LEAST_SECONDS), MOST_SECONDS));
  };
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
          {backTo}
        </button>
        <h2>{en.howYouPlay}</h2>
        <p>{en.quizAbout(count, en.ages[age])}</p>
        <fieldset aria-label={en.howYouPlay} className="ways">
          {(["teams", "run", "trip"] as const).map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={way === one}
              onClick={() => onState((before) => ({ ...before, way: one }))}
            >
              <b>{en.waysToPlay[one].name}</b>
              <span>{en.waysToPlay[one].about}</span>
            </button>
          ))}
        </fieldset>
        {way === "run" && <p>{en.beforeRunning}</p>}
        {way === "trip" && <p>{en.beforeTravelling}</p>}
        {hasTeams && <h3>{en.whoPlays}</h3>}
        {hasTeams &&
          teams.map((name, team) => (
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
        {hasTeams && teams.length < mostTeams && (
          <button
            type="button"
            onClick={() =>
              setTeams([...teams, en.teamNames.find((name) => !teams.includes(name))!])
            }
          >
            {en.addTeam}
          </button>
        )}
        <div className="seconds">
          <label htmlFor="seconds">{en.secondsEach}</label>
          <button
            type="button"
            aria-label={en.fewerSeconds}
            onClick={() => setSeconds(seconds - 5)}
          >
            −
          </button>
          <input
            id="seconds"
            type="number"
            min={LEAST_SECONDS}
            max={MOST_SECONDS}
            value={typed ?? seconds}
            onChange={(event) => {
              setTyped(event.target.value);
              const wanted = event.target.valueAsNumber;
              if (wanted >= LEAST_SECONDS && wanted <= MOST_SECONDS) keepSeconds(wanted);
            }}
            onBlur={() => setTyped(null)}
          />
          <button type="button" aria-label={en.moreSeconds} onClick={() => setSeconds(seconds + 5)}>
            +
          </button>
        </div>
        {hasTeams && (
          <label className="check">
            <input
              type="checkbox"
              checked={speed}
              onChange={() => onState((before) => ({ ...before, speed: !speed }))}
            />
            {en.speedPoints}
          </label>
        )}
        <label className="check">
          <input
            type="checkbox"
            checked={sound}
            onChange={() => onState((before) => ({ ...before, sound: !sound }))}
          />
          {en.quizSounds}
        </label>
        <div className="actions">
          <button type="submit" className="main" disabled={count === 0}>
            {hasTeams ? en.startQuiz : en.startRun}
          </button>
          <button type="button" onClick={() => playSound("right")}>
            {en.trySound}
          </button>
        </div>
      </form>
    </main>
  );
}

const quizItemId = (lesson: QuizSource) => `quiz:${lesson.id}`;

function quizDeck(lesson: QuizSource, game: QuizGame): Deck {
  const board = quizBoard(game);
  const slide: Slide = { id: `quiz-${board.number}`, text: "", look: childrenLook, board };
  return { itemId: quizItemId(lesson), kind: "quiz", title: lesson.title, slides: [slide] };
}

/** The sound that belongs to what just happened. */
function soundFor(before: QuizGame, after: QuizGame): Sound | null {
  if (after.phase === "over") return "winner";
  if (after.phase === "answering") return "hand";
  if (after.phase === "frozen") return "timeUp";
  if (after.phase === "told" && isRun(after)) return "right";
  if (after.phase === "told" && after.road) return after.road.hasMoved ? "right" : "wrong";
  if (after.phase === "told") {
    if (after.won) return "right";
    return before.phase === "asking" ? "timeUp" : "wrong";
  }
  return after.out.length > before.out.length ? "wrong" : null;
}

interface QuizPageProps extends ChildrenProps {
  lesson: QuizSource;
  backTo: string;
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
  const runs = isRun(game);
  const travels = game.road !== null;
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
    const isWrong =
      next.phase === "asking" && (action.type === "answer" || action.type === "judge");
    const isQuiet = action.type === "tell" && !runs;
    const sound = isWrong ? "wrong" : isQuiet ? null : soundFor(game, next);
    if (sound && state.sound) playSound(sound);
  };
  /** Goes on at once, without points, when the class does not need this question any more. */
  const skip = () => {
    const next = playQuiz(playQuiz(game, { type: "tell" }), { type: "next" });
    onGames([...games, next]);
    show(next, true);
    if (next.phase === "over" && state.sound) playSound("winner");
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
  /** A class that travels meets a question again when nobody has answered it. */
  const endsWithSkip = isLast && (!travels || round?.isAgain === true);
  const isJudged = question?.kind === "order";
  const answer = (option: number) => play({ type: "answer", option, now: Date.now() });
  const giveRight = () =>
    play(
      isJudged
        ? { type: "judge", isRight: true, now: Date.now() }
        : { type: "answer", option: round!.answer, now: Date.now() },
    );
  const lastLabel = travels ? en.endTrip : runs ? en.endRun : en.showWinner;
  const main =
    phase === "start"
      ? { label: en.firstQuestion, run: () => play({ type: "next" }) }
      : phase === "reading"
        ? { label: en.startClock, run: () => play({ type: "clock", now: Date.now() }) }
        : phase === "told"
          ? { label: isLast ? lastLabel : en.nextQuestion, run: () => play({ type: "next" }) }
          : phase === "over"
            ? { label: en.endQuiz, run: props.onLeave }
            : phase === "asking" && (runs || travels)
              ? {
                  label: runs ? en.freeze : isJudged ? en.sayOrder : en.showFingers,
                  run: () => play({ type: "freeze" }),
                }
              : phase === "asking" || (phase === "frozen" && runs)
                ? { label: en.showAnswer, run: () => play({ type: "tell" }) }
                : { label: travels ? en.rightStep : en.theyAreRight, run: giveRight };
  /** A clicker or a second press of Enter must not end a question that is still open. */
  const isOpen = phase === "asking" || phase === "answering" || (phase === "frozen" && travels);
  useKeys((key) => {
    const letter = "abcd".indexOf(key.toLowerCase());
    if (key === "Enter" || key === " " || key === "ArrowRight" || key === "PageDown") {
      if (!isOpen) main.run();
    } else if (/^[1-4]$/.test(key) && travels) {
      if (Number(key) <= board.options.length) answer(Number(key) - 1);
    } else if (/^[1-4]$/.test(key)) play({ type: "team", team: Number(key) - 1, now: Date.now() });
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
              {props.backTo}
            </button>
            <button type="button" className="quiet" disabled={games.length < 2} onClick={undo}>
              {en.undo}
            </button>
          </div>
          {phase === "start" && (
            <p>{travels ? en.howToTravel : runs ? en.howToRun : en.howToPlay}</p>
          )}
          {question && phase !== "over" && (
            <>
              <h2>{question.ask}</h2>
              {(phase === "reading" || phase === "asking") && (
                <p>
                  {phase === "reading"
                    ? teams.length === 0
                      ? en.readToRunners
                      : en.readAloud
                    : travels
                      ? en.talkTogether
                      : runs
                        ? en.runNow
                        : en.tapFirstTeam}
                </p>
              )}
              {phase === "frozen" && (
                <p>{runs ? en.askRunners : isJudged ? en.countOrder : en.countFingers}</p>
              )}
            </>
          )}
          {teams.length > 0 && (phase === "reading" || phase === "asking") && (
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
            </fieldset>
          )}
          {phase === "asking" && (
            <div className="desk-clock">
              <button
                type="button"
                onClick={() => play({ type: endsAt === null ? "clock" : "pause", now: Date.now() })}
              >
                {endsAt === null ? en.goOnClock : en.pauseClock}
              </button>
              <button type="button" onClick={() => play({ type: "more", time: 10_000 })}>
                {en.addTime}
              </button>
            </div>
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
          {mayAnswer(game) && (
            <>
              {game.answering !== null && <p>{en.answers(teams[game.answering]!.name)}</p>}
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
                        <kbd aria-hidden="true">{optionMark(option, board)}</kbd>
                        {text}
                      </button>
                    ))}
              </fieldset>
              <button
                type="button"
                className="quiet"
                onClick={() =>
                  play(travels ? { type: "tell" } : { type: "notThisTeam", now: Date.now() })
                }
              >
                {travels ? en.showAnswer : en.notThisTeam}
              </button>
            </>
          )}
          {question && round && phase !== "over" && (
            <p className="secret">
              <b>{en.rightAnswer}</b>{" "}
              {question.kind === "order"
                ? question.events
                    .map((event) => optionMark(round.options.indexOf(event), board))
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
          {/* Another button each time, so a second click cannot press what comes after it. */}
          <button key={`${game.at}-${phase}`} type="button" className="go" onClick={main.run}>
            {main.label}
          </button>
          {/* It keeps its room when it is not needed, or the others would move under the hand. */}
          <button type="button" className="skip" data-shown={isOpen} onClick={skip}>
            {endsWithSkip ? lastLabel : en.nextQuestion}
          </button>
        </div>
        {props.covers}
      </footer>
    </>
  );
}
