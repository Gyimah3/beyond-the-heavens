import { ownLessonSteps, readyQuestions } from "@bth/core";
import type { Age, OwnLesson } from "@bth/core";

/** What a teacher can use of a lesson with children of one age. */
export function readyFor(lesson: OwnLesson, age: Age) {
  const { slides } = ownLessonSteps(lesson, age).deck;
  const questions = readyQuestions(lesson.questions).filter((one) => one.ages.includes(age));
  return { slides, questions };
}
