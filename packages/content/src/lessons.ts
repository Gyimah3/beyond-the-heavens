import type { Lesson } from "@bth/core";
import water from "./lessons/water.json";

/** Lessons that come with the app. docs/children-sources.md says where they are from. */
export const lessons = [water] as Lesson[];

/** Hymns that children know or learn easily, by their number in Christ in Song. */
export const childrenHymns = [283, 579, 852, 68, 761, 67, 323, 40, 643, 729, 495];
