const biblica = (years) =>
  `Copyright © ${years} Biblica, Inc. Shared under CC BY-SA 4.0. Headings and notes are left out here. The original work by Biblica, Inc. is available for free at www.biblica.com and open.bible.`;

/** The first one is where a church starts. */
export const bibles = [
  {
    id: "kjv",
    source: "eng-kjv2006",
    name: "King James Version",
    short: "KJV",
    language: "English",
    credit: "Public domain. Printing it in the United Kingdom needs permission.",
  },
  {
    id: "web",
    source: "engwebp",
    name: "World English Bible",
    short: "WEB",
    language: "English",
    credit: "Public domain.",
  },
  {
    id: "bsb",
    source: "engbsb",
    name: "Berean Standard Bible",
    short: "BSB",
    language: "English",
    credit: "Public domain.",
  },
  {
    id: "asv",
    source: "eng-asv",
    name: "American Standard Version",
    short: "ASV",
    language: "English",
    credit: "Public domain.",
  },
  {
    id: "twi-asante",
    source: "twiasante",
    name: "Asante Twi Bible",
    short: "Asante Twi",
    language: "Asante Twi",
    credit: biblica("1996, 2020"),
  },
  {
    id: "twi-akuapem",
    source: "twi",
    name: "Akuapem Twi Bible",
    short: "Akuapem Twi",
    language: "Akuapem Twi",
    credit: biblica("1996, 2020"),
  },
  {
    id: "ewe",
    source: "ewe",
    name: "Ewe Bible",
    short: "Eʋegbe",
    language: "Ewe",
    credit: biblica("1988, 2006, 2020"),
  },
];
