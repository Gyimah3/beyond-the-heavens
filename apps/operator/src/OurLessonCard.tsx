import { ages, pageSlides } from "@bth/core";
import type { Age, OwnLesson } from "@bth/core";
import { en, Screen } from "@bth/ui";
import { questionSlide } from "./quizPreview";
import { readyFor } from "./readyFor";

/** The first screen that the class will see. */
export function LessonPicture({ lesson, age }: { lesson: OwnLesson; age: Age }) {
  const firstOf = (one: Age) =>
    lesson.pages.flatMap((page) => pageSlides(page, lesson.title, one))[0];
  // Another age is better than nothing.
  const first = [age, ...ages].map(firstOf).find(Boolean);
  const [question] = lesson.questions;
  const slide = first ?? (question ? questionSlide(question, false) : null);
  return (
    <span className="thumbnail" aria-hidden="true" data-empty={slide === null}>
      {slide && <Screen slide={slide} still />}
    </span>
  );
}

interface OurLessonCardProps {
  lesson: OwnLesson;
  age: Age;
  onTell: () => void;
  onPlay: () => void;
  onChange: () => void;
  onCopy: () => void;
  onDelete: () => void;
}

export function OurLessonCard({ lesson, age, ...props }: OurLessonCardProps) {
  const { slides, questions } = readyFor(lesson, age);
  const isEmpty = slides.length === 0 && questions.length === 0;
  const hasMore = lesson.pages.length > 0 || lesson.questions.length > 0;
  return (
    <article className="lesson-card" aria-labelledby={`own-${lesson.id}`}>
      <LessonPicture {...{ lesson, age }} />
      <div>
        <h2 id={`own-${lesson.id}`}>{lesson.title.trim() || en.unnamedLesson}</h2>
        <small>
          {isEmpty && hasMore
            ? en.nothingForAge(en.ages[age])
            : en.aboutLesson(slides.length, questions.length)}
        </small>
        <div>
          {(slides.length > 0 || questions.length === 0) && (
            <button
              type="button"
              className="main"
              disabled={slides.length === 0}
              onClick={props.onTell}
            >
              {en.tellLesson}
            </button>
          )}
          {questions.length > 0 && (
            <button
              type="button"
              className={slides.length === 0 ? "main" : undefined}
              onClick={props.onPlay}
            >
              {en.playQuiz}
            </button>
          )}
        </div>
        <div className="card-tools">
          <button type="button" onClick={props.onChange}>
            {en.changeLesson}
          </button>
          <button type="button" onClick={props.onCopy}>
            {en.copy}
          </button>
          <button type="button" onClick={props.onDelete}>
            {en.delete}
          </button>
        </div>
      </div>
    </article>
  );
}
