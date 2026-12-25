import { expect, test } from "vitest";
import { distanceToPrefix, fold, spellOut } from "./text";

test.each([
  ["Señor, ÁRBOL", "senor, arbol"],
  ["Ɔdɔ yɛ", "odo ye"],
  ["Don’t / don't", "dont / dont"],
  ["Straße, Bjørn", "strasse, bjorn"],
])("fold %s", (from, to) => expect(fold(from)).toBe(to));

test.each([
  ["amzing", "amazing", 1],
  ["amzi", "amazing", 1],
  ["gracs", "graceful", 1],
  ["graec", "grace", 1],
  ["grace", "grace", 0],
  ["cat", "mountain", 3],
])("distance from %s to the start of %s", (typed, word, distance) => {
  expect(distanceToPrefix(typed, word)).toBe(distance);
});

test.each([
  ["Heav'n and pow’r, ev'ry", "Heaven and power, every"],
  ["O'er all, tho' brought thro' the tho't", "Over all, though brought through the thought"],
  ["wash'd in God's day; don't", "washed in God's day; don't"],
])("spellOut %s", (from, to) => expect(spellOut(from)).toBe(to));
