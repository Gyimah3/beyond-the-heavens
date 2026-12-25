import { describe, expect, test } from "vitest";
import {
  builtInThemes,
  contrast,
  dimFor,
  findTheme,
  isMoving,
  isReadable,
  plainLook,
  starterPictures,
  veil,
} from "./theme";

const white = { ...plainLook, color: "#ffffff" };
const dark = { ...plainLook, color: "#101010" };

test("contrast follows the WCAG formula", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
});

test("words are easy to read in every theme that comes with the app", () => {
  for (const { id, look } of builtInThemes) {
    const picture = starterPictures.find((one) => one.id === look.picture);
    expect({ id, isReadable: isReadable(look, picture) }).toEqual({ id, isReadable: true });
    expect({ id, known: !look.picture || picture !== undefined }).toEqual({ id, known: true });
  }
  expect(new Set(builtInThemes.map(({ id }) => id)).size).toBe(builtInThemes.length);
});

describe("dimFor", () => {
  const picture = (darkest: number, brightest: number) => ({ darkest, brightest });

  test("leaves a dark picture alone behind white words", () => {
    expect(dimFor(white, picture(0, 0.05))).toBe(0);
  });
  test("darkens a bright picture just enough for white words", () => {
    const dim = dimFor(white, picture(0.2, 1));
    expect(dim).toBeGreaterThan(30);
    expect(isReadable({ ...white, picture: "x", dim }, picture(0.2, 1))).toBe(true);
    expect(isReadable({ ...white, picture: "x", dim: dim - 5 }, picture(0.2, 1))).toBe(false);
  });
  test("lightens a dark picture behind dark words", () => {
    expect(veil(dark.color)).toBe("#ffffff");
    expect(veil(white.color)).toBe("#000000");
    expect(dimFor(dark, picture(0.7, 1))).toBe(0);
    expect(dimFor(dark, picture(0, 0.3))).toBeGreaterThan(30);
  });
  test("does its best when nothing would be enough", () => {
    expect(dimFor({ ...plainLook, color: "#777777" }, picture(0, 1))).toBeLessThanOrEqual(90);
  });
});

test("a glow counts too when there is no picture", () => {
  expect(isReadable({ ...white, background: "#000000", glow: "#ffffff" })).toBe(false);
  expect(isReadable({ ...white, background: "#000000" })).toBe(true);
});

test("knows which backgrounds move", () => {
  for (const id of ["scene:river", "a.mp4", "a.webm", "a.gif"]) expect(isMoving(id)).toBe(true);
  for (const id of ["starter:sunrise", "a.webp"]) expect(isMoving(id)).toBe(false);
});

test("findTheme uses the song's theme, then the church's, then ours", () => {
  const mine = { id: "mine", name: "Mine", look: dark };
  const all = [...builtInThemes, mine];
  expect(findTheme(all, "mine", "black").id).toBe("mine");
  expect(findTheme(all, "deleted", "black").id).toBe("black");
  expect(findTheme(all, undefined, "deleted").id).toBe(builtInThemes[0]!.id);
});
