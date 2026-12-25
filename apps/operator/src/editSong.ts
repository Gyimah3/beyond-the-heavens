import { lyricsToText, parseLyrics, parseOrder } from "@bth/core";
import type { Song } from "@bth/core";

export interface SongFields {
  title: string;
  words: string;
  author: string;
  copyright: string;
  ccli: string;
  hymnal: string;
  number: string;
  order: string;
}

export const emptySong: Song = {
  id: "",
  title: "",
  author: "",
  copyright: "",
  ccli: "",
  language: "",
  sections: [],
  order: [],
  numbers: [],
};

export function songToFields(song: Song): SongFields {
  const { title, author, copyright, ccli } = song;
  return {
    title,
    words: lyricsToText(song.sections),
    author,
    copyright,
    ccli,
    hymnal: song.numbers[0]?.hymnal ?? "",
    number: song.numbers[0]?.number ?? "",
    order: song.order.join(" "),
  };
}

/** `original` keeps what the form does not show, such as numbers in other hymnals. */
export function fieldsToSong(
  original: Song,
  fields: SongFields,
): { song: Song; unknown: string[] } {
  const { sections, order: pasted } = parseLyrics(fields.words);
  const typed = parseOrder(fields.order, sections);
  const hymnal = fields.hymnal.trim();
  const number = fields.number.trim();
  const firstLine = sections[0]?.text.split("\n")[0]?.replace(/[\s,;:.]+$/, "") ?? "";
  const song = {
    ...original,
    title: fields.title.trim() || firstLine,
    author: fields.author.trim(),
    copyright: fields.copyright.trim(),
    ccli: fields.ccli.trim(),
    sections,
    order: fields.order.trim() === "" ? pasted : typed.order,
    numbers: [...(hymnal && number ? [{ hymnal, number }] : []), ...original.numbers.slice(1)],
  };
  return { song, unknown: typed.unknown };
}
