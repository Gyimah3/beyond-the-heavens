import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { lyricsToText, parseLyrics, parseOrder, playOrder, songSlides } from "./song";
import type { Song } from "./song";
import { themes } from "./theme";

const song = (part: Partial<Song>): Song => ({
  id: "1",
  title: "River of Light",
  author: "",
  copyright: "",
  ccli: "",
  language: "",
  sections: [],
  order: [],
  numbers: [],
  ...part,
});
const names = (text: string) => parseLyrics(text).sections.map(({ name }) => name);

describe("parseLyrics", () => {
  test("blank lines make verses", () => {
    expect(parseLyrics("one\ntwo\n\n \nthree\r\nfour\n")).toEqual({
      sections: [
        { name: "v1", text: "one\ntwo" },
        { name: "v2", text: "three\nfour" },
      ],
      order: [],
    });
  });

  test("understands the usual headings, with or without brackets", () => {
    const text =
      "[Verse 1]\na\n\nPre-Chorus:\nb\n\nRefrain\nc\n\nBridge 2\nd\n\nV2\ne\n\nIntro\nf\n\nTag\ng";
    expect(names(text)).toEqual(["v1", "p", "c", "b2", "v2", "i", "e"]);
  });

  test("takes verse numbers off the words", () => {
    expect(parseLyrics("1. first\n\n2) second\n\n3\nthird").sections).toEqual([
      { name: "v1", text: "first" },
      { name: "v2", text: "second" },
      { name: "v3", text: "third" },
    ]);
  });

  test("leaves words that only look like a heading", () => {
    expect(parseLyrics("Bridge over the river\nflow").sections[0]?.text).toBe(
      "Bridge over the river\nflow",
    );
    expect(parseLyrics("C\nD").sections[0]?.text).toBe("C\nD");
  });

  test("a heading may stand alone above its words", () => {
    expect(parseLyrics("Chorus\n\nsing").sections).toEqual([{ name: "c", text: "sing" }]);
  });

  test("a repeated chorus is kept once and gives the play order", () => {
    const parsed = parseLyrics("a\n\nChorus\nsing\n\nb\n\nChorus\nsing\n\nChorus");
    expect(parsed.sections.map(({ name }) => name)).toEqual(["v1", "c", "v2"]);
    expect(parsed.order).toEqual(["v1", "c", "v2", "c", "c"]);
  });

  test("never drops words when two parts have the same heading", () => {
    expect(names("Verse 1\na\n\nVerse 1\nb\n\nChorus\nc\n\nChorus\nd")).toEqual([
      "v1",
      "v2",
      "c",
      "c2",
    ]);
  });

  test("any words survive being saved and opened again", () => {
    const words = fc.array(fc.array(fc.stringMatching(/^[a-z 1C.)[\]:]{1,12}$/), { maxLength: 5 }));
    fc.assert(
      fc.property(words, (blocks) => {
        const once = parseLyrics(blocks.map((lines) => lines.join("\n")).join("\n\n")).sections;
        expect(parseLyrics(lyricsToText(once)).sections).toEqual(once);
      }),
    );
  });
});

describe("playOrder", () => {
  const sections = ["v1", "v2", "c", "b"].map((name) => ({ name, text: name }));

  test("sings the chorus after every verse unless told otherwise", () => {
    expect(playOrder({ sections, order: [] })).toEqual(["v1", "c", "v2", "c", "b", "c"]);
  });
  test("puts a pre-chorus before the chorus", () => {
    const withPre = [...sections.slice(0, 3), { name: "p", text: "p" }];
    expect(playOrder({ sections: withPre, order: [] })).toEqual(["v1", "p", "c", "v2", "p", "c"]);
  });
  test("starts with the chorus when the song does", () => {
    const first = ["c", "v1", "v2"].map((name) => ({ name, text: name }));
    expect(playOrder({ sections: first, order: [] })).toEqual(["c", "v1", "c", "v2", "c"]);
  });
  test("follows a chosen order and skips parts that no longer exist", () => {
    expect(playOrder({ sections, order: ["v2", "v9", "c"] })).toEqual(["v2", "c"]);
  });
  test("a song never disappears because its order points nowhere", () => {
    expect(playOrder({ sections: sections.slice(0, 1), order: ["v9"] })).toEqual(["v1"]);
  });
});

test("parseOrder reads what people type, and reports what it does not know", () => {
  const sections = ["v1", "c", "v2"].map((name) => ({ name, text: name }));
  expect(parseOrder("V1, c  v2 C", sections)).toEqual({
    order: ["v1", "c", "v2", "c"],
    unknown: [],
  });
  expect(parseOrder("v1 x v3", sections)).toEqual({ order: ["v1"], unknown: ["x", "v3"] });
});

describe("songSlides", () => {
  const theme = themes.sapphire;

  test("splits long parts evenly", () => {
    const text = "1a\n2a\n3a\n4a\n5a";
    const slides = songSlides(song({ sections: [{ name: "v1", text }] }), { theme, lines: 4 });
    expect(slides.map((slide) => slide.text)).toEqual(["1a\n2a\n3a", "4a\n5a"]);
    expect(slides.map((slide) => slide.section)).toEqual(["v1", "v1"]);
  });

  test("gives every slide its own id, also when the chorus repeats", () => {
    const sections = parseLyrics("a\n\nb\n\nChorus\nc").sections;
    const slides = songSlides(song({ sections }), { theme, lines: 4 });
    expect(slides.map((slide) => slide.text)).toEqual(["a", "c", "b", "c"]);
    expect(new Set(slides.map(({ id }) => id)).size).toBe(4);
  });

  test("shows the rights on the first slide only, and not for free songs", () => {
    const sections = parseLyrics("a\n\nb").sections;
    const footers = (part: Partial<Song>) =>
      songSlides(song({ sections, ...part }), { theme, lines: 4 }).map(({ footer }) => footer);
    expect(footers({ copyright: "© 2020 Someone", author: "A. Writer", ccli: "77" })).toEqual([
      "River of Light, A. Writer. © 2020 Someone. CCLI 77",
      undefined,
    ]);
    expect(footers({ copyright: "Public domain" })).toEqual([undefined, undefined]);
  });

  test("wears the theme", () => {
    const [slide] = songSlides(song({ sections: [{ name: "v1", text: "a" }] }), {
      theme: { background: "#000000", color: "#ffffff", font: "serif" },
      lines: 4,
    });
    expect(slide).toMatchObject({ background: "#000000", color: "#ffffff", font: "serif" });
    expect(slide).not.toHaveProperty("glow");
  });
});
