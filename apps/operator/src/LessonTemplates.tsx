import { childrenLook, hideWords, lessonTemplates } from "@bth/core";
import type { Lesson, LessonTemplate, OwnLesson, Slide } from "@bth/core";
import { en, pictureUrl, Screen } from "@bth/ui";
import { LessonPicture } from "./OurLessonCard";
import { questionSlide } from "./quizPreview";

interface LessonTemplatesProps {
  /** Lessons that come with the app. */
  ready: Lesson[];
  own: OwnLesson[];
  onTemplate: (template: LessonTemplate) => void;
  onCopyReady: (lesson: Lesson) => void;
  onCopyOwn: (lesson: OwnLesson) => void;
  onLeave: () => void;
}

/** One screen of each template, made from a lesson that comes with the app. */
function sampleOf(template: LessonTemplate, { pages, verse, questions }: Lesson): Slide {
  const slide = { id: template.id, look: childrenLook, text: "" };
  switch (template.id) {
    case "story":
      return {
        ...slide,
        layout: "story",
        image: pages.at(-3)!.picture,
        text: pages.at(-3)!.words.young,
      };
    case "verse":
      return { ...slide, text: hideWords(verse.text, 1), reference: verse.reference };
    case "topic":
      return { ...slide, layout: "title", heading: en.topicSample };
    case "quiz":
      return questionSlide(
        questions.find(({ kind }) => kind === "choice")!,
        false,
      );
  }
}

/** The first step to an own lesson: what kind, or which one to change. */
export function LessonTemplates(props: LessonTemplatesProps) {
  const { ready, own } = props;
  const sample = ready.find(({ id }) => id === "water") ?? ready[0];
  return (
    <main className="children">
      <div className="children-all">
        <div className="page-title">
          <button type="button" className="quiet back" onClick={props.onLeave}>
            {en.allLessons}
          </button>
          <h2>{en.chooseTemplate}</h2>
          <p>{en.chooseTemplateAbout}</p>
        </div>
        <ul className="templates-list">
          {lessonTemplates.map((template) => (
            <li key={template.id}>
              <button type="button" onClick={() => props.onTemplate(template)}>
                <span className="thumbnail" aria-hidden="true">
                  {sample && <Screen slide={sampleOf(template, sample)} still />}
                </span>
                <b>{en.lessonTemplates[template.id].name}</b>
                <span>{en.lessonTemplates[template.id].about}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="page-title">
          <h2>{en.startFromLesson}</h2>
          <p>{en.startFromLessonAbout}</p>
        </div>
        <ul className="copy-list">
          {own.map((lesson) => {
            const title = lesson.title.trim() || en.unnamedLesson;
            return (
              <li key={lesson.id}>
                <button
                  type="button"
                  aria-label={en.copyOfLesson(title)}
                  onClick={() => props.onCopyOwn(lesson)}
                >
                  <LessonPicture lesson={lesson} age="middle" />
                  <b>{title}</b>
                </button>
              </li>
            );
          })}
          {ready.map((lesson) => (
            <li key={lesson.id}>
              <button
                type="button"
                aria-label={en.copyOfLesson(lesson.title)}
                onClick={() => props.onCopyReady(lesson)}
              >
                <img src={pictureUrl(lesson.picture)} alt="" loading="lazy" />
                <b>{lesson.title}</b>
              </button>
            </li>
          ))}
        </ul>
        <small>{en.pictureCredit}</small>
      </div>
    </main>
  );
}
