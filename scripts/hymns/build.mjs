// Builds packages/content/src/books/christ-in-song.json. See docs/hymn-sources.md.
//
//   git clone https://github.com/GospelSounders/adventhymnals
//   git -C adventhymnals checkout 9ceabd7c413e6fbeb4555be5b4a9c989a87f6867
//   node scripts/hymns/build.mjs adventhymnals/content/02.christ-in-song
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const folder = process.argv[2];
if (!folder) throw new Error("Give the folder that holds the hymns");
const corrections = JSON.parse(readFileSync(join(import.meta.dirname, "corrections.json"), "utf8"));

/** Their choruses are missing in the source. */
const incomplete = [197, 850];

const songs = readdirSync(folder, { recursive: true })
  .filter((name) => name.endsWith("docs.md"))
  .map((name) => read(readFileSync(join(folder, name), "utf8")))
  .filter(({ number }) => !incomplete.includes(Number(number)))
  .toSorted((a, b) => Number(a.number) - Number(b.number));

const book = {
  id: "christ-in-song-1908",
  hymnal: "Christ in Song",
  copyright: "Public domain",
  language: "en",
  songs,
};
const target = join(import.meta.dirname, "../../packages/content/src/books/christ-in-song.json");
writeFileSync(target, `${JSON.stringify(book, null, 1)}\n`);
console.log(`${songs.length} hymns`);

function read(page) {
  const [, number, heading] = /^## (\d+)\. (.*)$/m.exec(page);
  const title = /^Title \|(.*)$/m.exec(page)?.[1].replaceAll("|", "").trim() || heading;
  const author = /^Author \|(.*)$/m.exec(page)?.[1].replaceAll("|", "").trim() ?? "";
  let words = /```txt\n([\s\S]*?)```/.exec(page)[1];
  for (const [hymn, wrong, right] of corrections) {
    if (hymn !== Number(number)) continue;
    if (!words.includes(wrong)) throw new Error(`Hymn ${hymn} has no "${wrong}"`);
    words = words.replace(wrong, right);
  }

  const sections = [];
  const order = [];
  let chorus = null;
  for (const block of words.split(/\n\s*\n/)) {
    let text = block.trim();
    if (text === "") continue;
    const isChorus = /^(Chorus|Refrain)( No\. \d)?:/.test(text);
    const repeats = /\[(Chorus|Refrain)[\]}]/.test(text);
    text = text
      .replace(/^(Chorus|Refrain)( No\. \d)?:|^\d+\.\s*$/m, "")
      .replace(/\[(Chorus|Refrain)[\]}]/g, "")
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n");
    const kind = isChorus ? "c" : "v";
    let section = sections.find((known) => known.text === text && known.name[0] === kind);
    if (!section) {
      const count = sections.filter(({ name }) => name[0] === kind).length + 1;
      section = { name: isChorus && count === 1 ? "c" : `${kind}${count}`, text };
      sections.push(section);
    }
    order.push(section.name);
    if (isChorus) chorus = section.name;
    if (repeats) order.push(chorus);
  }
  return {
    id: number.padStart(3, "0"),
    number: `${Number(number)}`,
    title: title
      .replace(/^"(.*)"$/, "$1")
      .replace(/(_\d)+$/, "")
      .replaceAll("--", "—"),
    author: ["-", "undefined", "Unknown", "Anon.", '"Heart Hymns"'].includes(author) ? "" : author,
    sections,
    order,
  };
}
