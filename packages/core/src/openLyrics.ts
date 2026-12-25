import { freeName } from "./song";
import type { Song } from "./song";

type Imported = Omit<Song, "id">;

interface Element {
  name: string;
  attributes: Record<string, string>;
  children: (Element | string)[];
}

/** Reads one song in the OpenLyrics format (https://docs.openlyrics.org). Throws when it cannot. */
export function parseOpenLyrics(xml: string): Imported {
  const root = parseXml(xml);
  if (root.name !== "song") throw new Error("This is not an OpenLyrics song");
  const properties = child(root, "properties");
  const list = (group: string, name: string) => children(child(properties, group), name);
  const value = (name: string) => plain(child(properties, name));
  const titles = list("titles", "title");

  const verses = children(child(root, "lyrics"), "verse");
  const language = verses[0]?.attributes["lang"];
  const sections: Song["sections"] = [];
  for (const verse of verses) {
    // The same verse may be there in several languages. Take the first language only.
    if (verse.attributes["lang"] !== undefined && verse.attributes["lang"] !== language) continue;
    const text = children(verse, "lines").map(linesToText).filter(Boolean).join("\n");
    if (text === "") continue;
    const name = (verse.attributes["name"] ?? "").toLowerCase();
    const known = /^[vcpbieo](\d+[a-z]?)?$/.test(name);
    sections.push({ name: freeName(known ? name : "o", sections), text });
  }
  if (sections.length === 0) throw new Error("This song has no words");

  const names = sections.map(({ name }) => name);
  const order = value("verseOrder").toLowerCase().split(/\s+/);
  return {
    title: plain(titles[0]) || sections[0]!.text.split("\n")[0]!,
    author: list("authors", "author").map(plain).filter(Boolean).join(", "),
    copyright: value("copyright"),
    ccli: value("ccliNo"),
    language: language ?? titles[0]?.attributes["lang"] ?? "",
    sections,
    // "v1" also stands for its parts "v1a" and "v1b".
    order: order.flatMap((wanted) =>
      names.includes(wanted)
        ? [wanted]
        : names.filter((name) => wanted !== "" && name.replace(/[a-z]$/, "") === wanted),
    ),
    numbers: list("songbooks", "songbook").flatMap(({ attributes }) =>
      attributes["name"] && attributes["entry"]
        ? [{ hymnal: attributes["name"], number: attributes["entry"] }]
        : [],
    ),
  };
}

export function toOpenLyrics(song: Imported, modified: string): string {
  const optional = (name: string, value: string) =>
    value === "" ? [] : [`    <${name}>${escape(value)}</${name}>`];
  const language = song.language === "" ? "" : ` lang="${escape(song.language)}"`;
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<song xmlns="http://openlyrics.info/namespace/2009/song" version="0.9" createdIn="Beyond Worship" modifiedIn="Beyond Worship" modifiedDate="${escape(modified)}">`,
    "  <properties>",
    `    <titles><title>${escape(song.title)}</title></titles>`,
    ...(song.author === ""
      ? []
      : [`    <authors><author>${escape(song.author)}</author></authors>`]),
    ...optional("copyright", song.copyright),
    ...optional("ccliNo", song.ccli),
    ...optional("verseOrder", song.order.join(" ")),
    ...(song.numbers.length === 0
      ? []
      : [
          "    <songbooks>",
          ...song.numbers.map(
            ({ hymnal, number }) =>
              `      <songbook name="${escape(hymnal)}" entry="${escape(number)}"/>`,
          ),
          "    </songbooks>",
        ]),
    "  </properties>",
    "  <lyrics>",
    ...song.sections.flatMap(({ name, text }) => [
      `    <verse name="${escape(name)}"${language}>`,
      `      <lines>${text.split("\n").map(escape).join("<br/>")}</lines>`,
      "    </verse>",
    ]),
    "  </lyrics>",
    "</song>",
    "",
  ].join("\n");
}

function linesToText(lines: Element): string {
  const read = (node: Element | string): string => {
    if (typeof node === "string") return node.replace(/\s+/g, " ");
    if (node.name === "br") return "\n";
    return node.name === "comment" ? "" : node.children.map(read).join("");
  };
  return read(lines)
    .split("\n")
    .map((line) => line.replace(/ +/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function children(parent: Element | undefined, name: string): Element[] {
  return (parent?.children ?? []).filter(
    (node): node is Element => typeof node !== "string" && node.name === name,
  );
}

const child = (parent: Element | undefined, name: string) => children(parent, name)[0];

function plain(element: Element | undefined): string {
  const read = (node: Element | string): string =>
    typeof node === "string" ? node : node.children.map(read).join("");
  return element ? read(element).replace(/\s+/g, " ").trim() : "";
}

const TOKEN =
  /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>|([^<]+)/gy;

/** Enough XML for song files. Anything unusual, such as a DOCTYPE, is refused. */
function parseXml(xml: string): Element {
  const top: Element = { name: "", attributes: {}, children: [] };
  const open = [top];
  const source = xml.replace(/^\uFEFF/, "");
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < source.length) {
    const token = TOKEN.exec(source);
    if (!token) throw new Error("This file is damaged or not XML");
    const [, data, closing, fullName, attributes = "", empty, text] = token;
    const parent = open.at(-1)!;
    if (data !== undefined) parent.children.push(data);
    if (text !== undefined) parent.children.push(unescape(text));
    if (fullName === undefined) continue;
    const name = withoutPrefix(fullName);
    if (closing) {
      if (parent.name !== name || open.length === 1) throw new Error("This file is damaged");
      open.pop();
      continue;
    }
    const element: Element = { name, attributes: readAttributes(attributes), children: [] };
    parent.children.push(element);
    if (!empty) open.push(element);
  }
  const roots = top.children.filter((node) => typeof node !== "string");
  if (open.length > 1 || roots.length !== 1) throw new Error("This file is not complete");
  return roots[0]!;
}

function readAttributes(text: string): Record<string, string> {
  return Object.fromEntries(
    [...text.matchAll(/([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, a, b]) => [
      withoutPrefix(name!),
      unescape(a ?? b ?? ""),
    ]),
  );
}

const withoutPrefix = (name: string) => name.slice(name.indexOf(":") + 1);

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function unescape(text: string): string {
  return text.replace(/&([^;\s]*);?/g, (_, name: string) => {
    const code = /^#(?:x([0-9a-f]{1,6})|(\d{1,7}))$/i.exec(name);
    if (code) return String.fromCodePoint(code[1] ? parseInt(code[1], 16) : Number(code[2]));
    const character = ENTITIES[name];
    if (character === undefined) throw new Error("This file uses an unknown code");
    return character;
  });
}

function escape(text: string): string {
  return text
    .replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`)
    .replace(/[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu, "");
}
