import type { ServiceTemplate } from "@bth/core";
import christInSong from "./books/christ-in-song.json";
import general from "./books/general.json";
import adventist from "./profiles/seventh-day-adventist.json";
import anyChurch from "./profiles/general.json";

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

/** What a church starts with. Everything in it can be changed in the app. */
export interface Profile {
  id: string;
  name: string;
  /** Hymnals that come first in search. */
  hymnals: string[];
  /** The usual orders of service. */
  templates: ServiceTemplate[];
}

export const books: Book[] = [general, christInSong];
export const profiles: Profile[] = [anyChurch, adventist];
