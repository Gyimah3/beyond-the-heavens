import type { Age, ChurchPage, LocalHymnal, ServiceTemplate, SlideTemplate } from "@bth/core";
import christInSong from "./books/christ-in-song.json";
import general from "./books/general.json";
import wellKnown from "./books/well-known.json";
import sdaHymnal from "./numbers/sda-hymnal.json";
import adventist from "./profiles/seventh-day-adventist.json";
import anyChurch from "./profiles/general.json";
import churchSlides from "./slides/church.json";

/** Hymns that come with the app. docs/hymn-sources.md says where each book is from. */
export interface Book {
  id: string;
  hymnal: string | null;
  copyright: string;
  language: string;
  songs: {
    id: string;
    number?: string;
    title: string;
    author: string;
    sections: { name: string; text: string }[];
    order: string[];
  }[];
}

/** Which hymn has which number in a hymnal. docs/hymn-sources.md says how we know. */
export interface Numbering {
  id: string;
  hymnal: string;
  /** From the number to the id of a song that comes with the app. */
  songs: Record<string, string>;
}

/** What a church starts with. Everything in it can be changed in the app. */
export interface Profile {
  id: string;
  name: string;
  /** Hymnals that come first in search. */
  hymnals: string[];
  /** Hymnals for other languages. An empty list is fine. */
  local: LocalHymnal[];
  /** The day of the main service, from 0 for Sunday. New services get its date. */
  worshipDay: number;
  /** The usual orders of service. */
  templates: ServiceTemplate[];
  children: {
    /** Asks for the class. */
    group: string;
    /** Names of the classes, where the church has them. */
    ages: Partial<Record<Age, string>>;
    /** What the church adds to the templates for new lessons. */
    pages: ChurchPage[];
  };
  /** Slides to begin with. */
  slides: {
    /** Templates that this church needs most often. */
    first: string[];
    /** Templates that only this church has. */
    own: SlideTemplate[];
  };
}

export const books: Book[] = [general, wellKnown, christInSong];
export const numberings: Numbering[] = [sdaHymnal];
export const profiles = [anyChurch, adventist] as Profile[];

/** All templates for slides that a church can choose from, those that it needs most first. */
export function slideTemplates({ slides: { first, own } }: Profile): SlideTemplate[] {
  const all = [...own, ...(churchSlides as SlideTemplate[])];
  const isFirst = ({ id }: SlideTemplate) => first.includes(id);
  return [
    ...all.filter(isFirst).toSorted((a, b) => first.indexOf(a.id) - first.indexOf(b.id)),
    ...all.filter((one) => !isFirst(one)),
  ];
}
