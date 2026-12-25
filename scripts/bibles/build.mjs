// Makes the Bible texts in packages/content/bibles from the files of eBible.org.
// docs/bible-sources.md says which files. Run: node scripts/bibles/build.mjs <folder>
// The folder holds one unpacked folder for each Bible, such as eng-kjv2006.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { readUsfm } from "../../packages/content/src/usfm.ts";
import { bibles } from "./list.mjs";

const from = process.argv[2];
if (!from) throw new Error("Give the folder with the unpacked files");
const target = resolve(import.meta.dirname, "../../packages/content/bibles");

for (const { id, source, ...about } of bibles) {
  const files = readdirSync(join(from, source)).filter((name) => name.endsWith(".usfm"));
  const order = bibleOrder();
  const books = files
    .map((name) => readFileSync(join(from, source, name), "utf8"))
    // Introductions and word lists are books of their own in these files.
    .filter((text) => order.includes(/\\id (\w{3})/.exec(text)?.[1]))
    .map(readUsfm)
    .toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  if (books.length !== 66) throw new Error(`${id} has ${books.length} books`);
  const lines = Object.entries(about).map(([key, value]) => `# ${key}: ${value}`);
  for (const book of books) {
    lines.push(`@ ${book.id} ${book.name}`);
    for (const { chapter, verse, last, text } of book.verses) {
      lines.push(`${chapter}:${verse}${last === verse ? "" : `-${last}`} ${text}`);
    }
  }
  writeFileSync(join(target, `${id}.txt`), `${lines.join("\n")}\n`);
  console.log(
    id,
    books.reduce((sum, book) => sum + book.verses.length, 0),
    "verses",
  );
}

function bibleOrder() {
  const reference = resolve(import.meta.dirname, "../../packages/core/src/reference.ts");
  return [...readFileSync(reference, "utf8").matchAll(/^ {2}\["(\w{3})"/gm)].map(([, id]) => id);
}
