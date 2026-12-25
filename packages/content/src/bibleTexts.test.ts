import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bibleBooks } from "@bth/core";
import { expect, test } from "vitest";

const folder = join(import.meta.dirname, "../bibles");
const verses: Record<string, number> = {
  "kjv.txt": 31_102,
  "asv.txt": 31_086,
  "web.txt": 31_098,
  "bsb.txt": 31_086,
  "twi-asante.txt": 31_100,
  "twi-akuapem.txt": 31_100,
  "ewe.txt": 31_103,
};

test("every Bible that comes with the app is counted here", () => {
  expect(readdirSync(folder).toSorted()).toEqual(Object.keys(verses).toSorted());
});

test.each(Object.entries(verses))("%s is whole", (file, count) => {
  const lines = readFileSync(join(folder, file), "utf8").trimEnd().split(/\r?\n/);
  const books = lines.filter((line) => line.startsWith("@ ")).map((line) => line.slice(2, 5));
  expect(books).toEqual(bibleBooks.map(({ id }) => id));
  expect(lines.filter((line) => /^\d+:\d+(-\d+)? \S/.test(line))).toHaveLength(count);
  expect(lines.filter((line) => /^# (name|short|language|credit): \S/.test(line))).toHaveLength(4);
  // Marks of the source must never reach a church.
  expect(lines.filter((line) => /[\\|<>*{}]|strong=/.test(line))).toEqual([]);
});
