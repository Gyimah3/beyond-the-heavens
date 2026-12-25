import type { Deck, Slide } from "./live";
import type { QuizQuestion } from "./quiz";
import { plainLook } from "./theme";
import type { Look } from "./theme";

/** Children of 4 to 6, 7 to 9 and 10 to 12. */
export const ages = ["young", "middle", "older"] as const;
export type Age = (typeof ages)[number];
export type ForAges = Record<Age, string>;

/** A Bible story for one class, with what a child can take home from it. */
export interface Lesson {
  id: string;
  title: string;
  /** For its card and its first screen. */
  picture: string;
  passage: string;
  /** The one thing children should remember. */
  remember: string;
  /** A question about their own life, before the story starts. */
  opening: ForAges;
  pages: { picture: string; words: ForAges; teacher: string }[];
  /** What it means at home and at school now. Lines that start with - are points. */
  today: ForAges & { picture: string };
  /** Questions for the class to talk about. Only the teacher sees them. */
  talk: string[];
  verse: { text: string; reference: string };
  prayer: string;
  week: ForAges;
  /** One more step for churches with their own way of teaching, by the id of the profile. */
  church: Record<string, { heading: string; words: ForAges; teacher: string }>;
  questions: QuizQuestion[];
}

export interface LessonWords {
  start: string;
  remember: string;
  today: string;
  verse: string;
  prayer: string;
  week: string;
}

/** Bright, but calm enough for the pictures to stand out. */
export const childrenLook: Look = { ...plainLook, background: "#123b8f", glow: "#08756f" };

/** Something to show step by step, with words that only the teacher sees. */
export interface Steps {
  deck: Deck;
  notes: string[];
}

export const lessonItemId = (id: string) => `lesson:${id}`;

export function lessonSteps(lesson: Lesson, age: Age, words: LessonWords, church?: string): Steps {
  const own = church === undefined ? undefined : lesson.church[church];
  const steps: { slide: Omit<Slide, "id" | "look">; note: string }[] = [
    {
      slide: {
        text: "",
        layout: "cover",
        heading: lesson.title,
        image: lesson.picture,
      },
      note: words.start,
    },
    { slide: { text: "", layout: "title", heading: lesson.opening[age] }, note: words.start },
    ...lesson.pages.map(({ picture, words: told, teacher }) => ({
      slide: { text: told[age], layout: "story" as const, image: picture },
      note: teacher,
    })),
    {
      slide: { text: words.remember, layout: "title", heading: lesson.remember },
      note: lesson.talk.join("\n"),
    },
    {
      slide: {
        text: lesson.today[age],
        layout: "side",
        heading: words.today,
        image: lesson.today.picture,
      },
      note: lesson.talk.join("\n"),
    },
    ...(own
      ? [
          {
            slide: { text: own.words[age], heading: own.heading, layout: "points" as const },
            note: own.teacher,
          },
        ]
      : []),
    { slide: { text: lesson.verse.text, reference: lesson.verse.reference }, note: words.verse },
    { slide: { text: lesson.prayer, heading: words.prayer, layout: "points" }, note: words.prayer },
    { slide: { text: lesson.week[age], heading: words.week, layout: "points" }, note: words.week },
  ];
  const slides = steps.map(({ slide }, index) => ({
    id: `${age}-${index}`,
    look: childrenLook,
    ...slide,
  }));
  return {
    deck: { itemId: lessonItemId(lesson.id), kind: "lesson", title: lesson.title, slides },
    notes: steps.map(({ note }) => note),
  };
}
