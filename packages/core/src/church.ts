/** A hymnal that is sung in some countries and languages, in place of the usual one. */
export interface LocalHymnal {
  /** Two letters, such as GH. */
  country: string;
  languages: string[];
  hymnal: string;
}

export interface ChurchHymnals {
  /** The usual ones, which are in English. */
  hymnals: string[];
  local: LocalHymnal[];
}

const ENGLISH = "English";

/** The hymnals of a church, the one of its main language first. */
export function hymnalsOf(
  { hymnals, local }: ChurchHymnals,
  country: string,
  languages: string[],
): string[] {
  const nearestFirst = fromHereFirst(local, country);
  const inLanguage = (language: string) =>
    language === ENGLISH
      ? hymnals
      : nearestFirst.filter((one) => one.languages.includes(language)).map((one) => one.hymnal);
  return [...new Set([...languages.flatMap(inLanguage), ...hymnals])];
}

/** What a church can choose from: English, the languages of its country, and then all others. */
export function languagesFor(
  { local }: ChurchHymnals,
  country: string,
  others: string[],
): string[] {
  const here = local.filter((one) => one.country === country);
  const sungIn = (all: LocalHymnal[]) => all.flatMap(({ languages }) => languages);
  return [...new Set([ENGLISH, ...sungIn(here), ...others, ...sungIn(local)])];
}

/** Keeps the order of things that are in the same language. */
export function byLanguage<Item extends { language: string }>(
  items: Item[],
  languages: string[],
): Item[] {
  const place = ({ language }: Item) => {
    const at = languages.indexOf(language);
    return at === -1 ? languages.length : at;
  };
  return items.toSorted((a, b) => place(a) - place(b));
}

const fromHereFirst = (local: LocalHymnal[], country: string) =>
  local.toSorted((a, b) => Number(b.country === country) - Number(a.country === country));
