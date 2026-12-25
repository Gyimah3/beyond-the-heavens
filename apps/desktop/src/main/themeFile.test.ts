import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, createLooks } from "@bth/content";
import { plainLook } from "@bth/core";
import { afterEach, beforeEach, expect, test } from "vitest";
import { readThemeFile, writeThemeFile } from "./themeFile";

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const computer = (name: string) => {
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  return createLooks(result.db, join(folder, name));
};
const webp = Buffer.from("RIFF0000WEBP\npic\nture");

test("a theme moves to another computer with its picture", () => {
  const first = computer("first");
  const picture = first.addPicture({ name: "Hall", darkest: 0.1, brightest: 0.9 }, webp);
  const theme = { id: "a", name: "Youth", look: { ...plainLook, picture: picture.id, dim: 40 } };
  const file = join(folder, "Youth.bththeme");
  writeThemeFile(file, theme, first);

  const second = computer("second");
  const moved = readThemeFile(file, second);
  expect(moved).toMatchObject({ name: "Youth", look: theme.look });
  expect(moved.id).not.toBe("a");
  expect(second.themes()[0]).toEqual(moved);
  expect(second.pictures()[0]).toEqual(picture);
  expect(readFileSync(second.pictureFile(picture.id)!)).toEqual(webp);
});

test("a theme with a picture of the app, or none, needs no picture in the file", () => {
  const looks = computer("first");
  for (const look of [plainLook, { ...plainLook, picture: "scene:sea" }]) {
    const file = join(folder, "x.bththeme");
    writeThemeFile(file, { id: "a", name: "X", look }, looks);
    expect(readThemeFile(file, looks).look).toEqual(look);
  }
});

test.each([
  ["no JSON", "hello"],
  ["another file", "{}"],
  [
    "a look that is not allowed",
    JSON.stringify({
      format: "beyond-worship-theme",
      version: 1,
      name: "X",
      look: { ...plainLook, background: "url(http://x)" },
    }),
  ],
])("refuses %s and adds nothing", (_, text) => {
  const looks = computer("first");
  const before = looks.themes();
  const file = join(folder, "bad.bththeme");
  writeFileSync(file, text);
  expect(() => readThemeFile(file, looks)).toThrow(/./);
  expect(looks.themes()).toEqual(before);
});
