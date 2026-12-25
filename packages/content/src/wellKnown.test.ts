import { fold, playOrder } from "@bth/core";
import { describe, expect, test } from "vitest";
import { books } from "./library";

const book = books.find(({ id }) => id === "well-known-hymns")!;
const lines = (text: string) => text.split("\n");

describe("the hymns that many churches share", () => {
  test.each([
    "Praise to the Lord, the Almighty",
    "All People That on Earth Do Dwell",
    "Silent Night, Holy Night",
    "Now Thank We All Our God",
    "There Is a Green Hill Far Away",
    "Breathe on Me, Breath of God",
    "Jesus Shall Reign Where'er the Sun",
    "Joyful, Joyful, We Adore Thee",
    "And Can It Be?",
    "Be Still, My Soul",
    "Christ, Whose Glory Fills the Skies",
    "Like a River Glorious",
    "Be Thou My Vision",
    "Were You There?",
    "Lord of the Sabbath and Its Light",
    "Hear Our Prayer, O Lord",
  ])("%s is there", (title) => {
    expect(book.songs.map((song) => song.title)).toContain(title);
  });

  test("they have no number, because each hymnal counts in its own way", () => {
    expect(book.hymnal).toBeNull();
    expect(book.songs.filter(({ number }) => number !== undefined)).toEqual([]);
  });

  test("each names who wrote the words, and has an own id", () => {
    expect(book.songs.filter(({ author }) => author === "")).toEqual([]);
    expect(new Set(book.songs.map(({ id }) => id)).size).toBe(book.songs.length);
  });

  test("nothing of the file they came from is left in the words", () => {
    const odd = book.songs.flatMap(({ title, sections }) =>
      sections
        .flatMap(({ text }) => lines(text))
        .filter((line) => !/^["']?[A-Z][^{}|_\d[\]]*$/.test(line) || /\s{2}|--| [,;.!?]/.test(line))
        .map((line) => `${title}: ${line}`),
    );
    expect(odd).toEqual([]);
  });

  test("no line is too long for the projector, and no verse is one line", () => {
    const sections = book.songs.flatMap((song) => song.sections);
    expect(sections.flatMap(({ text }) => lines(text)).filter((line) => line.length > 74)).toEqual(
      [],
    );
    expect(sections.filter(({ text }) => lines(text).length < 2)).toEqual([]);
  });

  // Some words in these are younger than the hymn, or nobody could show us how old they are.
  test.each([
    "And Have the Bright Immensities",
    "Draw Us in the Spirit's Tether",
    "O God of Light",
    "This Little Light of Mine",
    "If You But Trust in God to Guide You",
    "Jesus, Guide Our Way",
    "Eternal Love, We Have No Good",
  ])("%s stays out until its rights are clear", (title) => {
    expect(book.songs.map((song) => song.title)).not.toContain(title);
  });

  test("a chorus follows every verse", () => {
    for (const song of book.songs) {
      if (!song.sections.some(({ name }) => name === "c")) continue;
      const order = playOrder(song);
      expect(order.filter((name) => name === "c").length).toBe(song.sections.length - 1);
    }
  });

  test("none is in the other books already", () => {
    const start = (text: string) =>
      fold(text)
        .replace(/[^a-z]/g, "")
        .slice(0, 90);
    const known = new Set(
      books
        .filter(({ id }) => id !== book.id)
        .flatMap(({ songs }) => songs.map(({ sections }) => start(sections[0]!.text))),
    );
    expect(book.songs.filter(({ sections }) => known.has(start(sections[0]!.text)))).toEqual([]);
  });
});
