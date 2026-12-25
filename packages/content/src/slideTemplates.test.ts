import { readFileSync } from "node:fs";
import { join } from "node:path";
import { builtInDesigns, slideLayouts, slidesFromTemplate, slotsOf } from "@bth/core";
import { expect, test } from "vitest";
import { profiles, slideTemplates } from "./library";

const all = profiles.flatMap(slideTemplates);
const bible = readFileSync(join(import.meta.dirname, "../bibles/kjv.txt"), "utf8").split(/^@ /m);

test("a church sees the templates that it needs most first, and those of its own", () => {
  const ids = Object.fromEntries(
    profiles.map((profile) => [profile.id, slideTemplates(profile).map(({ id }) => id)]),
  );
  expect(ids["general"]!.slice(0, 3)).toEqual(["sermon", "announcements", "welcome"]);
  expect(ids["seventh-day-adventist"]!.slice(0, 2)).toEqual(["sermon", "sabbath-school"]);
  expect(ids["general"]).not.toContain("sabbath-school");
  for (const { id, slides } of profiles) {
    expect(new Set(ids[id]).size).toBe(ids[id]!.length);
    for (const first of slides.first) expect(ids[id]).toContain(first);
    for (const usual of ["baptism", "wedding", "funeral", "prayer-meeting", "youth", "bible-study"])
      expect(ids[id]).toContain(usual);
  }
});

test("every template uses layouts, places and designs that exist", () => {
  const designs = builtInDesigns.map(({ id }) => id);
  for (const template of all) {
    expect(template.designs.length).toBeGreaterThanOrEqual(3);
    for (const design of template.designs) expect(designs).toContain(design);
    for (const { layout, words = {}, hints = {}, table = [] } of template.slides) {
      expect(slideLayouts).toContain(layout);
      const places = Object.keys(slotsOf(layout));
      for (const slot of Object.keys({ ...words, ...hints })) expect(places).toContain(slot);
      for (const row of table) expect(row).toHaveLength(table[0]!.length);
    }
    let count = 0;
    expect(slidesFromTemplate(template, () => `${(count += 1)}`).length).toBeGreaterThan(3);
  }
});

const verses = all
  .flatMap(({ slides }) => slides)
  .flatMap(({ words: { source, body } = {} }) => (source && body ? [{ source, body }] : []));

test("every verse has the exact words of the King James Version", () => {
  expect(verses.length).toBeGreaterThan(10);
  for (const { source, body } of verses) {
    const [, book, place] = /^(.+) (\d+:\d+), KJV$/.exec(source)!;
    const name = book === "Psalm" ? "Psalms" : book!;
    const part = bible.find((one) => one.split("\n")[0]!.slice(4).trim() === name);
    const line = part?.split("\n").find((one) => one.startsWith(`${place} `));
    // The verse may end a slide although the sentence goes on.
    expect(line?.replace(/:$/, ".")).toBe(`${place} ${body}`);
  }
});
