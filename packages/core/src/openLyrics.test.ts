import { expect, test } from "vitest";
import { parseOpenLyrics, toOpenLyrics } from "./openLyrics";

const file = `<?xml version="1.0" encoding="UTF-8"?>
<!-- a comment with <tags> -->
<song xmlns="http://openlyrics.info/namespace/2009/song" version="0.9" createdIn="Test">
  <properties>
    <titles><title lang="en">River &amp; Light</title><title>Other name</title></titles>
    <authors><author type="words">A. Writer</author><author>B. Tune</author></authors>
    <copyright>&#169; 2020 Someone</copyright>
    <ccliNo>12345</ccliNo>
    <verseOrder>v1 c v1</verseOrder>
    <songbooks><songbook name="Blue Book" entry="48"/><songbook name="No number"/></songbooks>
  </properties>
  <lyrics>
    <verse name="v1" lang="en">
      <lines>Light on the <chord root="D"/>water<br/>
        light   on the <tag name="red">hill</tag><comment>softly</comment></lines>
      <lines part="men"><![CDATA[a < b]]></lines>
    </verse>
    <verse name="v1" lang="es"><lines>Luz</lines></verse>
    <verse name="c"><lines>Sing</lines></verse>
  </lyrics>
</song>`;

test("reads an OpenLyrics file", () => {
  expect(parseOpenLyrics(file)).toEqual({
    title: "River & Light",
    author: "A. Writer, B. Tune",
    copyright: "© 2020 Someone",
    ccli: "12345",
    language: "en",
    sections: [
      { name: "v1", text: "Light on the water\nlight on the hill\na < b" },
      { name: "c", text: "Sing" },
    ],
    order: ["v1", "c", "v1"],
    numbers: [{ hymnal: "Blue Book", number: "48" }],
  });
});

test("reads files with split verses, prefixes and old line ends", () => {
  const xml = `\uFEFF<ol:song xmlns:ol="x"><ol:properties><ol:titles><ol:title>T</ol:title></ol:titles></ol:properties>
    <ol:lyrics><ol:verse name="v1a"><ol:lines>one\r\n</ol:lines></ol:verse><ol:verse name="v1b"><ol:lines>two</ol:lines></ol:verse></ol:lyrics></ol:song>`;
  expect(parseOpenLyrics(xml).sections).toEqual([
    { name: "v1a", text: "one" },
    { name: "v1b", text: "two" },
  ]);
});

test.each([
  ["nothing", ""],
  ["words", "Amazing"],
  ["another kind of file", "<html><body>x</body></html>"],
  ["a file that is cut off", file.slice(0, 700)],
  ["tags in the wrong order", "<song><a></song></a>"],
  ["a song with no words", "<song><properties/><lyrics/></song>"],
  ["an entity trick", '<!DOCTYPE song [<!ENTITY a "aaaa">]><song>&a;</song>'],
])("refuses %s", (_, text) => {
  expect(() => parseOpenLyrics(text)).toThrow(/file|song|code/);
});

test("writes a file that it can read again", () => {
  const song = {
    title: `<River> & "Light"`,
    author: "A, B",
    copyright: "©",
    ccli: "1",
    language: "tw",
    sections: [
      { name: "v1", text: "Ɔdɔ\n  two  spaces" },
      { name: "c", text: "x < y" },
    ],
    order: ["v1", "c", "c"],
    numbers: [{ hymnal: "Blue 'Book'", number: "48a" }],
  };
  const read = parseOpenLyrics(toOpenLyrics(song, "2026-12-25T10:00:00Z"));
  expect(read).toEqual({
    ...song,
    sections: [{ name: "v1", text: "Ɔdɔ\ntwo spaces" }, song.sections[1]],
  });
});
