export interface UsfmVerse {
  chapter: number;
  verse: number;
  /** Differs from `verse` when the translators joined some verses. */
  last: number;
  text: string;
}

export interface UsfmBook {
  id: string;
  /** In the language of the translation. */
  name: string;
  verses: UsfmVerse[];
}

const words = (names: string) => new Set(names.split(" "));
/** Their text was added by editors or stands outside the verses. */
const LEFT_OUT = words(
  "id ide rem h toc1 toc2 toc3 mt1 mt2 mt3 mt4 is1 ip ili ms1 mr s1 s2 s3 sr r d sp cl cd qa",
);
const PARAGRAPHS = words(
  "p m pmo pm pmc pr pc pi1 mi nb b q1 q2 q3 qr qc qm1 qm2 li1 li2 li3 li4 tr tc1 tc2 tcr1 tcr2",
);
const INSIDE = words("w add nd wj qs tl wh k bk it sc qt");

/** Reads the words of one book in USFM, the format in which Bibles are shared. */
export function readUsfm(source: string): UsfmBook {
  const text = source
    .replace(/^\uFEFF/, "")
    .replace(/\\(f|fe|x) .*?\\\1\*/gs, "")
    .replace(/\|[^\\|]*(?=\\\+?w\*)/g, "");
  const id = /\\id (\w{3})/.exec(text)?.[1] ?? "";
  const name = (/\\toc2 (.*)/.exec(text)?.[1] ?? /\\h (.*)/.exec(text)?.[1] ?? "").trim();
  const verses: UsfmVerse[] = [];
  let chapter = 0;
  let isLeftOut = true;

  const add = (more: string) => {
    const verse = verses.at(-1);
    if (verse && !isLeftOut) verse.text += more;
  };
  // Each part starts with a mark, such as \v or \wj*, and goes on until the next one.
  for (const [, mark = "", end, rest = ""] of text.matchAll(/\\\+?([a-z]+\d*)(\*)?([^\\]*)/g)) {
    if (mark === "c") {
      chapter = Number.parseInt(rest, 10);
      isLeftOut = true;
    } else if (mark === "v") {
      const [, from, to, start] = /^\s*(\d+)(?:-(\d+))?(.*)$/s.exec(rest)!;
      verses.push({ chapter, verse: Number(from), last: Number(to ?? from), text: start! });
      isLeftOut = false;
    } else if (LEFT_OUT.has(mark)) {
      isLeftOut = true;
    } else if (PARAGRAPHS.has(mark)) {
      // What stands before the first verse of a chapter belongs to no verse.
      isLeftOut = verses.at(-1)?.chapter !== chapter;
      add(` ${rest}`);
    } else if (INSIDE.has(mark)) {
      add(end ? rest : rest.replace(/^\s/, ""));
    } else {
      const at = verses.at(-1);
      throw new Error(`Unknown mark \\${mark} at ${id} ${chapter}:${at?.verse ?? 0}`);
    }
  }
  for (const verse of verses) verse.text = verse.text.replace(/¶/g, "").replace(/\s+/g, " ").trim();
  return { id, name, verses: verses.filter((verse) => verse.text !== "") };
}
