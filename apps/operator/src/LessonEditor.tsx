import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ages, emptyPage, hasPicture, moveItemTo, pageSlides, questionNeeds } from "@bth/core";
import type { Age, BibleInfo, OwnLesson, OwnPage, QuizQuestion } from "@bth/core";
import type { ChildrenWords, OperatorBridge } from "@bth/protocol";
import { en, Screen } from "@bth/ui";
import { addLessonSound, kindOfFile, MediaProblem } from "./lessonMedia";
import { MediaPicker, useAddFile } from "./MediaPicker";
import type { MediaSources } from "./MediaPicker";
import { PageFields } from "./PageFields";
import { KindChooser, QuestionFields } from "./QuestionFields";
import { copyIn, newQuestion, questionSlide } from "./quizPreview";
import { Strip } from "./Strip";
import { useKeys } from "./useKeys";
import { WordCheck } from "./WordCheck";

/** Which part of the lesson is open. */
export interface EditorPlace {
  tab: "pages" | "quiz";
  page: number;
  /** Null while a new question waits for its kind. */
  question: number | null;
}

interface LessonEditorProps {
  bridge: OperatorBridge;
  bibles: BibleInfo[];
  bible: string;
  names: ChildrenWords;
  sources: MediaSources;
  lesson: OwnLesson;
  isSaved: boolean;
  age: Age;
  onAge: (age: Age) => void;
  place: EditorPlace;
  onPlace: (place: EditorPlace) => void;
  onChange: (how: (lesson: OwnLesson) => OwnLesson) => void;
  onNotice: (notice: { text: string; undo?: () => void } | null) => void;
  onTell: () => void;
  onPlay: () => void;
  onLeave: () => void;
  still: boolean;
  /** Black, Clear and Logo. */
  covers: ReactNode;
}

const nextId = () => crypto.randomUUID();

/** The page as the class will see it, and beside it what the teacher can change. */
export function LessonEditor(props: LessonEditorProps) {
  const { lesson, names, sources, age, place, onPlace, onChange, onNotice, still } = props;
  const { pages, questions, title } = lesson;
  const isQuiz = place.tab === "quiz";
  const at = Math.min(place.page, pages.length - 1);
  const page = isQuiz ? undefined : pages[at];
  const asked = place.question === null ? -1 : Math.min(place.question, questions.length - 1);
  const question = isQuiz ? questions[asked] : undefined;
  const [step, setStep] = useState({ page: "", at: 0 });
  const [withAnswer, setWithAnswer] = useState(false);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isTooSmall, setIsTooSmall] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
  const [soundProblem, setSoundProblem] = useState<string | null>(null);

  const slides = page ? pageSlides(page, title, age) : [];
  const stepAt = page && step.page === page.id ? Math.min(step.at, slides.length - 1) : 0;
  const slide = question ? questionSlide(question, withAnswer) : (slides[stepAt] ?? null);
  const canTell = pages.some((one) => pageSlides(one, title, age).length > 0);
  const canPlay = questions.some((one) => questionNeeds(one) === null);

  const nameBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (nameBox.current?.value === "") nameBox.current.focus();
  }, []);

  const goTo = (part: Partial<EditorPlace>) => onPlace({ ...place, ...part });
  const setPages = (how: (pages: OwnPage[]) => OwnPage[]) =>
    onChange((before) => ({ ...before, pages: how(before.pages) }));
  const setQuestions = (how: (questions: QuizQuestion[]) => QuizQuestion[]) =>
    onChange((before) => ({ ...before, questions: how(before.questions) }));
  const changePage = (id: string, how: (page: OwnPage) => OwnPage) =>
    setPages((before) => before.map((one) => (one.id === id ? how(one) : one)));
  const changeQuestion = (next: QuizQuestion) =>
    setQuestions((before) => before.map((one) => (one.id === next.id ? next : one)));

  /** Puts a picture where the teacher is now. */
  const putPicture = (picture: string) => {
    setIsChoosing(false);
    if (question?.kind === "picture") changeQuestion({ ...question, picture });
    if (!page) return;
    if (page.layout === "verse") {
      setPages((before) =>
        before.toSpliced(at + 1, 0, { ...emptyPage(nextId(), "story"), picture }),
      );
      goTo({ page: at + 1 });
      return;
    }
    changePage(page.id, (before) => ({
      ...before,
      picture,
      layout: hasPicture(before.layout) ? before.layout : "side",
    }));
  };
  const dropped = useAddFile(sources, putPicture, isQuiz);
  const onDrop = (file: File) => {
    if (question ? question.kind !== "picture" : !page) return;
    setSoundProblem(null);
    if (page && kindOfFile(file) === "sound") {
      addLessonSound(file, props.bridge).then(
        (sound) => changePage(page.id, (before) => ({ ...before, sound })),
        (error: unknown) => {
          setSoundProblem(
            error instanceof MediaProblem ? error.message : en.mediaProblems.damaged(file.name),
          );
        },
      );
    } else void dropped.add(file);
  };
  const latestDrop = useRef(onDrop);
  useEffect(() => {
    latestDrop.current = onDrop;
  });
  useEffect(() => {
    // Before the app, which would make a background of the file.
    const drop = (event: DragEvent) => {
      const file = event.dataTransfer?.files[0];
      if (!file) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      latestDrop.current(file);
    };
    window.addEventListener("drop", drop, { capture: true });
    return () => window.removeEventListener("drop", drop, { capture: true });
  }, []);

  const select = (to: number) => goTo(isQuiz ? { question: to } : { page: to });
  const count = isQuiz ? questions.length : pages.length;
  const now = isQuiz ? asked : at;
  useKeys((key) => {
    if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown") {
      if (now < count - 1) select(now + 1);
    } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
      if (now > 0) select(now - 1);
      // Space too, or it would move what the class sees while someone writes here.
    } else return key === " ";
    return true;
  }, true);

  const addPage = () => {
    setPages((before) => before.toSpliced(at + 1, 0, emptyPage(nextId(), "story")));
    goTo({ page: at + 1 });
  };
  const move = (to: number) => {
    if (page) setPages((before) => moveItemTo(before, page.id, to));
    if (question) setQuestions((before) => moveItemTo(before, question.id, to));
    select(to);
  };
  const copy = () => {
    if (page) setPages((before) => copyIn(before, page.id, nextId()));
    if (question) setQuestions((before) => copyIn(before, question.id, nextId()));
    select(now + 1);
  };
  const remove = () => {
    if (page) {
      setPages((before) => before.filter(({ id }) => id !== page.id));
      const undo = () => {
        setPages((before) => before.toSpliced(at, 0, page));
        onNotice(null);
      };
      onNotice({ text: en.pageDeleted, undo });
    }
    if (question) {
      setQuestions((before) => before.filter(({ id }) => id !== question.id));
      const undo = () => {
        setQuestions((before) => before.toSpliced(asked, 0, question));
        onNotice(null);
      };
      onNotice({ text: en.questionDeleted, undo });
      if (questions.length === 1) goTo({ question: null });
    }
  };
  const undoPage = (text: string, before: OwnPage) => {
    const undo = () => {
      changePage(before.id, () => before);
      onNotice(null);
    };
    onNotice({ text, undo });
  };

  const media = slide?.image ?? slide?.video ?? slide?.board?.picture;
  const problem = dropped.problem ?? soundProblem;
  const checked = isQuiz ? [] : slides;

  return (
    <>
      <main className="children class lesson-editor">
        <section className="teacher" aria-label={isQuiz ? en.quizTab(0) : en.pages}>
          <div className="desk-top">
            <button type="button" className="quiet back" onClick={props.onLeave}>
              {en.allLessons}
            </button>
            <output>{props.isSaved ? en.saved : en.saving}</output>
          </div>
          <p>
            <label htmlFor="lesson-name">{en.lessonName}</label>
            <input
              id="lesson-name"
              ref={nameBox}
              type="text"
              maxLength={80}
              placeholder={en.lessonNameHint}
              value={title}
              onChange={(event) => {
                const name = event.target.value;
                onChange((before) => ({ ...before, title: name }));
              }}
            />
          </p>
          <div className="tabs">
            <button type="button" aria-pressed={!isQuiz} onClick={() => goTo({ tab: "pages" })}>
              {en.pages}
            </button>
            <button type="button" aria-pressed={isQuiz} onClick={() => goTo({ tab: "quiz" })}>
              {en.quizTab(questions.length)}
            </button>
          </div>
          {page && (
            <PageFields
              // Its own boxes and messages for each page.
              key={page.id}
              {...{ page, age, title }}
              bridge={props.bridge}
              bibles={props.bibles}
              bible={props.bible}
              ageName={en.ages[age]}
              onChange={(how) => changePage(page.id, how)}
              onChooseMedia={() => setIsChoosing(true)}
              onLost={undoPage}
            />
          )}
          {question && (
            <QuestionFields
              key={question.id}
              {...{ question, names }}
              onChange={changeQuestion}
              onChoosePicture={() => setIsChoosing(true)}
            />
          )}
          {isQuiz && !question && (
            <KindChooser
              onKind={(kind) => {
                setQuestions((before) => [...before, newQuestion(kind, nextId())]);
                setWithAnswer(false);
                goTo({ question: questions.length });
              }}
            />
          )}
        </section>
        <section className="class-stage">
          <figure data-testid="class-screen">
            <figcaption>
              <strong>{en.classWillSee}</strong>
              {isQuiz ? (
                question && (
                  <Choice
                    label={en.classWillSee}
                    names={[en.question, en.theAnswer]}
                    at={withAnswer ? 1 : 0}
                    onChoose={(one) => setWithAnswer(one === 1)}
                  />
                )
              ) : (
                <Choice
                  label={names.group}
                  names={ages.map((one) => (
                    <>
                      {names.ages[one] && <small>{names.ages[one]}</small>} {en.ages[one]}
                    </>
                  ))}
                  at={ages.indexOf(age)}
                  onChoose={(one) => props.onAge(ages[one]!)}
                />
              )}
            </figcaption>
            <div className="frame">
              {slide ? (
                <Screen
                  slide={slide}
                  still={still}
                  noFade
                  onMissing={() => media && setLost((before) => [...before, media])}
                />
              ) : (
                <div className="empty-page">
                  <b>{isQuiz ? en.whichKind : page ? en.pageIsEmpty : en.noPages}</b>
                  {!isQuiz && <span>{page ? en.pageIsEmptyAbout : en.noPagesAbout}</span>}
                </div>
              )}
            </div>
          </figure>
          {slides.length > 1 && (
            <Choice
              label={en.learnVerse}
              // A short verse has fewer steps, but always ends with first letters.
              names={[...en.learnSteps.slice(0, slides.length - 1), en.learnSteps.at(-1)!]}
              at={stepAt}
              onChoose={(one) => setStep({ page: page!.id, at: one })}
            />
          )}
          {(isTooSmall || problem || dropped.busy || (media && lost.includes(media))) && (
            <div className="stage-notes">
              {isTooSmall && !isQuiz && <output className="warning">{en.tooLong}</output>}
              {dropped.busy && <output>{en.addingPicture}</output>}
              {problem && <p role="alert">{problem}</p>}
              {media && lost.includes(media) && <p role="alert">{en.mediaMissing}</p>}
            </div>
          )}
          <div className="page-tools">
            <button
              type="button"
              className={isQuiz && !question ? undefined : "main"}
              onClick={isQuiz ? () => goTo({ question: null }) : addPage}
            >
              {isQuiz ? en.addQuestion : en.addPage}
            </button>
            {(page ?? question) && (
              <>
                <button type="button" disabled={now === 0} onClick={() => move(now - 1)}>
                  {en.moveEarlier}
                </button>
                <button type="button" disabled={now === count - 1} onClick={() => move(now + 1)}>
                  {en.moveLater}
                </button>
                <button type="button" onClick={copy}>
                  {isQuiz ? en.copyQuestion : en.copyPage}
                </button>
                <button type="button" onClick={remove}>
                  {isQuiz ? en.deleteQuestion : en.deletePage}
                </button>
              </>
            )}
          </div>
          <Strip
            label={isQuiz ? en.questions : en.pages}
            at={now}
            onSelect={select}
            items={
              isQuiz
                ? questions.map((one) => ({
                    id: one.id,
                    slide: questionSlide(one, false),
                    name: en.questionKinds[one.kind].name,
                  }))
                : pages.map((one) => ({
                    id: one.id,
                    slide: pageSlides(one, title, age)[0] ?? null,
                    name: one.guide?.name ?? en.pageLayouts[one.layout],
                  }))
            }
          />
          <WordCheck slides={checked} onChecked={setIsTooSmall} />
        </section>
      </main>
      <footer>
        <div>
          {isQuiz ? (
            <button type="button" className="main" disabled={!canPlay} onClick={props.onPlay}>
              {en.playQuiz}
            </button>
          ) : (
            <button type="button" className="main" disabled={!canTell} onClick={props.onTell}>
              {en.tellLesson}
            </button>
          )}
        </div>
        {props.covers}
      </footer>
      {isChoosing && (
        <MediaPicker
          sources={sources}
          onlyStill={isQuiz}
          onChoose={putPicture}
          onClose={() => setIsChoosing(false)}
        />
      )}
    </>
  );
}

interface ChoiceProps {
  label: string;
  names: readonly ReactNode[];
  at: number;
  onChoose: (at: number) => void;
}

/** A few small buttons, of which one is on. */
function Choice({ label, names, at, onChoose }: ChoiceProps) {
  return (
    <fieldset className="small-choice" aria-label={label}>
      {names.map((name, index) => (
        <button
          key={index}
          type="button"
          aria-pressed={index === at}
          onClick={() => onChoose(index)}
        >
          {name}
        </button>
      ))}
    </fieldset>
  );
}
