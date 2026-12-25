import type { Song } from "@bth/core";
import { describe, expect, test } from "vitest";
import { emptySong, fieldsToSong, songToFields } from "./editSong";

const song: Song = {
  id: "a",
  title: "River",
  author: "A. Writer",
  copyright: "© 2020",
  ccli: "7",
  language: "en",
  sections: [
    { name: "v1", text: "one" },
    { name: "c", text: "sing" },
  ],
  order: ["c", "v1"],
  numbers: [
    { hymnal: "Blue Book", number: "48" },
    { hymnal: "Red Book", number: "9" },
  ],
};

describe("editing a song", () => {
  test("changes nothing when nothing was typed", () => {
    expect(fieldsToSong(song, songToFields(song))).toEqual({ song, unknown: [] });
  });

  test("takes the first line as title when there is none", () => {
    const fields = { ...songToFields(emptySong), words: "First line,\nsecond" };
    expect(fieldsToSong(emptySong, fields).song.title).toBe("First line");
  });

  test("uses the order of pasted words, unless an order was typed", () => {
    const words = "a\n\nChorus\nc\n\nb\n\nChorus\nc";
    const fields = { ...songToFields(emptySong), words };
    expect(fieldsToSong(emptySong, fields).song.order).toEqual(["v1", "c", "v2", "c"]);
    expect(fieldsToSong(emptySong, { ...fields, order: "v2 c" }).song.order).toEqual(["v2", "c"]);
  });

  test("reports parts of the order that the song does not have", () => {
    const fields = { ...songToFields(song), order: "v1 v7" };
    expect(fieldsToSong(song, fields)).toMatchObject({ song: { order: ["v1"] }, unknown: ["v7"] });
  });

  test("a hymnal without a number is not kept, and other hymnals are", () => {
    const fields = { ...songToFields(song), number: " " };
    expect(fieldsToSong(song, fields).song.numbers).toEqual([{ hymnal: "Red Book", number: "9" }]);
  });
});
