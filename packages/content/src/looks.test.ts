import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { builtInThemes, plainLook, starterPictures } from "@bth/core";
import { afterEach, beforeEach, expect, test } from "vitest";
import { openDatabase } from "./database";
import { createLooks } from "./looks";
import type { Looks } from "./looks";

let folder: string;
let looks: Looks;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "bth-"));
  const result = openDatabase(":memory:");
  if (!result.ok) throw new Error(result.reason);
  looks = createLooks(result.db, join(folder, "pictures"));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const webp = (words: string) => Buffer.from(`RIFF0000WEBP${words}`);
const picture = { name: "Hall", darkest: 0.1, brightest: 0.9 };

test("starts with the themes and pictures that come with the app", () => {
  expect(looks.themes()).toEqual(builtInThemes);
  expect(looks.pictures()).toEqual(starterPictures);
});

test("a changed theme keeps its place, and removing the change gives the original back", () => {
  const changed = { ...builtInThemes[1]!, look: { ...plainLook, color: "#ff0000" } };
  looks.saveTheme(changed);
  expect(looks.themes()[1]).toEqual(changed);
  expect(looks.themes()).toHaveLength(builtInThemes.length);
  looks.removeTheme(changed.id);
  expect(looks.themes()).toEqual(builtInThemes);
});

test("own themes come first, newest first, and can be deleted and saved again", () => {
  const mine = (id: string) => ({ id, name: id, look: plainLook });
  looks.saveTheme(mine("a"));
  looks.saveTheme(mine("b"));
  looks.saveTheme({ ...mine("a"), name: "renamed" });
  expect(looks.themes().slice(0, 3)).toEqual([
    mine("b"),
    { ...mine("a"), name: "renamed" },
    builtInThemes[0],
  ]);
  looks.removeTheme("b");
  expect(looks.themes()[0]?.name).toBe("renamed");
});

test("keeps a copy of a picture, once", () => {
  const added = looks.addPicture(picture, webp("one"));
  expect(added).toMatchObject(picture);
  expect(added.id).toMatch(/^[0-9a-f]{64}\.webp$/);
  expect(looks.addPicture(picture, webp("one")).id).toBe(added.id);
  looks.addPicture(picture, webp("two"));
  expect(looks.pictures()).toHaveLength(starterPictures.length + 2);
  expect(readdirSync(join(folder, "pictures"))).toHaveLength(2);
  expect(readFileSync(looks.pictureFile(added.id)!)).toEqual(webp("one"));
});

test("keeps videos and moving pictures as they are", () => {
  const files = {
    gif: Buffer.from("GIF89a..."),
    mp4: Buffer.from("....ftypisom"),
    webm: Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4, 5, 6, 7, 8]),
  };
  for (const [kind, bytes] of Object.entries(files)) {
    const { id } = looks.addPicture(picture, bytes);
    expect(id).toMatch(new RegExp(`^[0-9a-f]{64}\\.${kind}$`));
    expect(looks.pictureFile(id)).toBe(join(folder, "pictures", id));
  }
});

test("keeps sounds beside the pictures, but never as a picture", () => {
  const files = {
    mp3: Buffer.from("ID3\u0003........."),
    wav: Buffer.from("RIFF0000WAVEfmt "),
    ogg: Buffer.from("OggS........"),
    m4a: Buffer.from("....ftypM4A "),
  };
  for (const [kind, bytes] of Object.entries(files)) {
    const id = looks.addSound(bytes);
    expect(id).toMatch(new RegExp(`^[0-9a-f]{64}\\.${kind}$`));
    expect(readFileSync(looks.pictureFile(id)!)).toEqual(bytes);
  }
  expect(looks.addSound(Buffer.from([0xff, 0xfb, 0x90, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatch(
    /mp3$/,
  );
  expect(looks.pictures()).toEqual(starterPictures);
  expect(() => looks.addPicture(picture, files.mp3)).toThrow("not a picture");
  expect(() => looks.addSound(webp("one"))).toThrow("not a sound");
  expect(() => looks.addSound(Buffer.from("#!/bin/sh"))).toThrow("not a sound");
});

test("a removed picture leaves the list, but slides that use it still have it", () => {
  const { id } = looks.addPicture(picture, webp("one"));
  looks.removePicture(id);
  expect(looks.pictures()).toEqual(starterPictures);
  expect(looks.pictureFile(id)).not.toBeNull();
  looks.addPicture(picture, webp("one"));
  expect(looks.pictures()).toHaveLength(starterPictures.length + 1);
});

test("reads only pictures, and only from its own folder", () => {
  writeFileSync(join(folder, "secret.webp"), "secret");
  for (const id of ["../secret.webp", "secret.webp", "", `${"a".repeat(64)}.webp`, "scene:sea"]) {
    expect(looks.pictureFile(id)).toBeNull();
  }
  expect(() => looks.addPicture(picture, Buffer.from("<svg>"))).toThrow("not a picture");
  expect(existsSync(join(folder, "pictures", "x"))).toBe(false);
});
