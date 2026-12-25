import type { Lesson } from "@bth/core";
import birth from "./lessons/birth.json";
import bread from "./lessons/bread.json";
import creation from "./lessons/creation.json";
import father from "./lessons/father.json";
import joseph from "./lessons/joseph.json";
import noah from "./lessons/noah.json";
import risen from "./lessons/risen.json";
import samaritan from "./lessons/samaritan.json";
import sea from "./lessons/sea.json";
import water from "./lessons/water.json";

/** Lessons that come with the app, as the Bible tells them. See docs/children-sources.md. */
export const lessons = [
  creation,
  noah,
  joseph,
  sea,
  birth,
  bread,
  water,
  samaritan,
  father,
  risen,
] as Lesson[];

/** Hymns that children know or learn easily, by their number in Christ in Song. */
export const childrenHymns = [283, 579, 852, 68, 761, 67, 323, 40, 643, 729, 495];
