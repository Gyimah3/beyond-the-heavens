import { ages, childrenLook, lessonItemId, lessonSteps } from "./lesson";
import type { Age, ForAges, Lesson, LessonWords, Steps } from "./lesson";
import type { Deck, Slide } from "./live";
import type { QuizQuestion } from "./quiz";

/** How a page can look. Each fits the screen by itself, so nothing has to be placed. */
export const pageLayouts = [
  "cover",
  "story",
  "side",
  "picture",
  "title",
  "points",
  "verse",
] as const;
export type PageLayout = (typeof pageLayouts)[number];

/** The same for every age, or words for each. */
export type AgeWords = string | ForAges;

/** Helps the teacher to fill a page. The class never sees it. */
export interface PageGuide {
  name: string;
  hint: string;
  /** Words that the template wrote. Alone they are not worth showing. */
  given: string;
}

export interface OwnPage {
  id: string;
  layout: PageLayout;
  heading: AgeWords;
  /** A line that starts with - is a point. */
  text: AgeWords;
  /** Notes. Only the teacher sees them. */
  teacher: string;
  /** Where a verse is from. */
  reference: string;
  /** Shows a verse again and again, each time with more words hidden. */
  learn: boolean;
  /** A picture, a GIF or a video. */
  picture?: string;
  sound?: { id: string; name: string };
  guide?: PageGuide;
}

/** A lesson that a teacher made. */
export interface OwnLesson {
  id: string;
  title: string;
  pages: OwnPage[];
  /** Also the ones that are not finished. */
  questions: QuizQuestion[];
}

export type LessonPart =
  | "front"
  | "opening"
  | "story"
  | "remember"
  | "today"
  | "verse"
  | "learn"
  | "meaning"
  | "situation"
  | "bible"
  | "can"
  | "prayer"
  | "week";

export type LessonGuides = Record<LessonPart, PageGuide>;
export type TemplateId = "story" | "verse" | "topic" | "quiz";

export interface LessonTemplate {
  id: TemplateId;
  pages: LessonPart[];
}

export const lessonTemplates: LessonTemplate[] = [
  {
    id: "story",
    pages: [
      "front",
      "opening",
      "story",
      "story",
      "story",
      "story",
      "remember",
      "today",
      "verse",
      "prayer",
      "week",
    ],
  },
  { id: "verse", pages: ["front", "opening", "learn", "meaning", "prayer", "week"] },
  { id: "topic", pages: ["front", "opening", "situation", "bible", "can", "prayer", "week"] },
  { id: "quiz", pages: [] },
];

const partLayouts: Record<LessonPart, PageLayout> = {
  front: "cover",
  opening: "title",
  story: "story",
  remember: "title",
  today: "side",
  verse: "verse",
  learn: "verse",
  meaning: "side",
  situation: "story",
  bible: "verse",
  can: "points",
  prayer: "points",
  week: "points",
};

/** A page that a church adds to templates, because it has its own way of teaching. */
export interface ChurchPage extends PageGuide {
  /** The part that it follows, for each template that has it. */
  after: Partial<Record<TemplateId, LessonPart>>;
  layout: PageLayout;
}

export const emptyPage = (id: string, layout: PageLayout): OwnPage => ({
  id,
  layout,
  heading: "",
  text: "",
  teacher: "",
  reference: "",
  learn: false,
});

function guidedPage(id: string, layout: PageLayout, { name, hint, given }: PageGuide): OwnPage {
  // On a title page the large words are the message, and what the template wrote stands below.
  const words = layout === "title" ? { text: given } : { heading: given };
  return { ...emptyPage(id, layout), ...words, guide: { name, hint, given } };
}

export function newOwnLesson(options: {
  template: LessonTemplate;
  guides: LessonGuides;
  church: ChurchPage[];
  nextId: () => string;
}): OwnLesson {
  const { template, guides, church, nextId } = options;
  const pages = template.pages.flatMap((part, index) => {
    const page = {
      ...guidedPage(nextId(), partLayouts[part], guides[part]),
      learn: part === "learn",
    };
    const isLastOfPart = template.pages[index + 1] !== part;
    const added = church
      .filter(({ after }) => isLastOfPart && after[template.id] === part)
      .map((one) => guidedPage(nextId(), one.layout, one));
    return [page, ...added];
  });
  return { id: nextId(), title: "", pages, questions: [] };
}

export const wordsFor = (words: AgeWords, age: Age): string =>
  typeof words === "string" ? words : words[age];

/** Keeps one text when all ages have the same. */
const joined = (words: ForAges): AgeWords =>
  ages.every((age) => words[age] === words.middle) ? words.middle : words;

/** Turns a lesson that comes with the app into one that can be changed. */
export function ownLessonOf(
  lesson: Lesson,
  options: { title: string; words: LessonWords; church: string | undefined; nextId: () => string },
): OwnLesson {
  const { title, words, church, nextId } = options;
  const told = ages.map((age) => lessonSteps(lesson, age, words, church));
  const [first] = told;
  const each = (at: number, field: "heading" | "text") => {
    const [young, middle, older] = told.map(({ deck }) => deck.slides[at]![field] ?? "");
    return joined({ young: young!, middle: middle!, older: older! });
  };
  const pages = first!.deck.slides.map(({ layout, image, reference = "" }, at) => ({
    ...emptyPage(nextId(), layout ?? "verse"),
    // The front page shows the name of the lesson, also after it was changed.
    heading: layout === "cover" ? "" : each(at, "heading"),
    text: each(at, "text"),
    teacher: first!.notes[at]!,
    reference,
    ...(image && { picture: image }),
  }));
  return { id: nextId(), title, pages, questions: structuredClone(lesson.questions) };
}

export function copyOwnLesson(lesson: OwnLesson, title: string, nextId: () => string): OwnLesson {
  return { ...structuredClone(lesson), id: nextId(), title };
}

export const isVideo = (picture: string) => /\.(mp4|webm)$/.test(picture);

/** Whether a page with this layout has a place for a picture. */
export const hasPicture = (layout: PageLayout) =>
  layout === "cover" || layout === "story" || layout === "side" || layout === "picture";
export const hasHeading = (layout: PageLayout) =>
  layout !== "story" && layout !== "picture" && layout !== "verse";
export const hasText = (layout: PageLayout) => layout !== "cover" && layout !== "picture";

type PageSlide = Omit<Slide, "id" | "look">;

/** What the class sees of a page. Nothing for a page that has nothing of its own yet. */
export function pageSlides(page: OwnPage, title: string, age: Age): Slide[] {
  const { layout, picture, sound, guide } = page;
  const ownHeading = hasHeading(layout) ? wordsFor(page.heading, age) : "";
  const heading = layout === "cover" && ownHeading.trim() === "" ? title : ownHeading;
  const text = hasText(layout) ? wordsFor(page.text, age) : "";
  const shown = hasPicture(layout) ? picture : undefined;
  const isWritten = [heading, text].some((words) => {
    return words.trim() !== "" && words.trim() !== guide?.given.trim();
  });
  if (!isWritten && !shown && !sound) return [];

  const media = {
    ...(shown && (isVideo(shown) ? { video: shown } : { image: shown })),
    ...(sound && !(shown && isVideo(shown)) && { sound: sound.id }),
  };
  const toSlides = (slides: PageSlide[]) =>
    slides.map((slide, index) => ({
      id: `${age}-${page.id}${index > 0 ? `-${index}` : ""}`,
      look: childrenLook,
      ...slide,
      ...media,
    }));

  if (layout === "verse") {
    const reference = page.reference.trim();
    return toSlides(
      (page.learn ? learnSteps(text) : [text]).map((words) => ({
        text: words,
        ...(reference !== "" && { reference }),
      })),
    );
  }
  if (!shown && (layout === "story" || layout === "cover")) {
    // Without its picture the words would stand small at the bottom of an empty screen.
    return toSlides([{ layout: "title", heading: heading || text, text: "" }]);
  }
  const drawn = layout === "side" && !shown ? "points" : layout;
  return toSlides([{ layout: drawn, text, ...(heading.trim() !== "" && { heading }) }]);
}

/** Like the steps of a lesson that comes with the app, so the same pages tell it. */
export function ownLessonSteps({ id, title, pages }: OwnLesson, age: Age): Steps {
  const steps = pages.flatMap((page) =>
    pageSlides(page, title, age).map((slide) => ({ slide, note: page.teacher })),
  );
  return {
    deck: {
      itemId: lessonItemId(id),
      kind: "lesson",
      title,
      slides: steps.map((one) => one.slide),
    },
    notes: steps.map(({ note }) => note),
  };
}

export type HideStep = 0 | 1 | 2 | 3;

/** Hides every third word, then two of three. In the end only first letters are left. */
export function hideWords(text: string, step: HideStep): string {
  let at = -1;
  return text.replace(/[\p{L}\p{M}\p{N}'’]+/gu, (word) => {
    at += 1;
    const letters = [...word];
    if (step === 3) return letters[0] + "_".repeat(letters.length - 1);
    const isHidden = step === 1 ? at % 3 === 1 : step === 2 && at % 3 !== 0;
    return isHidden ? "_".repeat(letters.length) : word;
  });
}

const learnSteps = (text: string) => [
  ...new Set(([0, 1, 2, 3] as const).map((step) => hideWords(text, step))),
];

/** Every picture and video that a lesson uses. */
export function picturesOf({ pages, questions }: OwnLesson): string[] {
  const found = [
    ...pages.map(({ picture }) => picture),
    ...questions.map((question) => (question.kind === "picture" ? question.picture : undefined)),
  ];
  return [...new Set(found.filter((picture): picture is string => Boolean(picture)))];
}

const seen = [
  "id",
  "text",
  "heading",
  "reference",
  "layout",
  "image",
  "video",
  "sound",
] as const satisfies (keyof Slide)[];

/** Whether the class sees exactly this lesson, not one from before it was changed. */
export function isSameDeck(live: Deck | null, deck: Deck): boolean {
  return (
    live?.itemId === deck.itemId &&
    live.slides.length === deck.slides.length &&
    live.slides.every((slide, at) => seen.every((part) => slide[part] === deck.slides[at]![part]))
  );
}
