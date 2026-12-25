import { expect, test } from "vitest";
import { byLanguage, hymnalsOf, languagesFor } from "./church";

const church = {
  hymnals: ["SDA Hymnal", "Christ in Song"],
  local: [
    { country: "GH", languages: ["Asante Twi", "Akuapem Twi"], hymnal: "Twi hymnal" },
    { country: "GH", languages: ["Ewe"], hymnal: "Ewe hymnal" },
    { country: "TG", languages: ["Ewe"], hymnal: "Togo hymnal" },
  ],
};

test("the hymnal of the main language comes first, and the usual ones stay", () => {
  expect(hymnalsOf(church, "", ["English"])).toEqual(["SDA Hymnal", "Christ in Song"]);
  expect(hymnalsOf(church, "GH", ["Akuapem Twi", "English"])).toEqual([
    "Twi hymnal",
    "SDA Hymnal",
    "Christ in Song",
  ]);
  expect(hymnalsOf(church, "GH", ["English", "Asante Twi", "Akuapem Twi"])).toEqual([
    "SDA Hymnal",
    "Christ in Song",
    "Twi hymnal",
  ]);
  expect(hymnalsOf({ hymnals: [], local: [] }, "GH", ["Ewe"])).toEqual([]);
});

test("a language that more countries sing in starts with the hymnal from here", () => {
  expect(hymnalsOf(church, "TG", ["Ewe"]).slice(0, 2)).toEqual(["Togo hymnal", "Ewe hymnal"]);
  // People who moved still sing in their own language.
  expect(hymnalsOf(church, "GB", ["Ewe"])).toContain("Ewe hymnal");
});

test("offers the languages of the country first", () => {
  expect(languagesFor(church, "GH", ["English", "Ewe", "French"])).toEqual([
    "English",
    "Asante Twi",
    "Akuapem Twi",
    "Ewe",
    "French",
  ]);
  expect(languagesFor(church, "", ["English", "French"])[1]).toBe("French");
});

test("puts what is in the languages of the church first, and keeps the order otherwise", () => {
  const all = [
    { id: "asv", language: "English" },
    { id: "ewe", language: "Ewe" },
    { id: "kjv", language: "English" },
    { id: "twi", language: "Twi" },
  ];
  expect(byLanguage(all, ["Ewe", "English"]).map(({ id }) => id)).toEqual([
    "ewe",
    "asv",
    "kjv",
    "twi",
  ]);
});
