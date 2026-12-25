import { presentationItemId } from "./presentation";

/** What a part of a service shows to the church. */
export type ServiceContent =
  | { kind: "song"; song: string; title: string }
  | { kind: "bible"; bible: string; book: string; chapter: number; verse: number; title: string }
  | { kind: "slides"; slides: string; title: string }
  | { kind: "text"; text: string; title: string };

/** What a part waits for. A part without this, such as a prayer, may stay empty. */
export const partNeeds = ["song", "verse"] as const;
export type PartNeeds = (typeof partNeeds)[number];

export interface ServiceItem {
  id: string;
  /** What happens, such as Opening hymn. Empty when the content says enough. */
  label: string;
  /** Null for a part that needs nothing on the screen, or has nothing yet. */
  content: ServiceContent | null;
  needs?: PartNeeds | undefined;
}

export interface Service {
  id: string;
  name: string;
  items: ServiceItem[];
}

export interface ServiceSummary {
  id: string;
  name: string;
  parts: number;
  /** Parts that show something. */
  filled: number;
  /** The first song, or else the first thing it shows. */
  first: string;
  changedAt: string;
}

export interface ServiceTemplate {
  id: string;
  name: string;
  parts: (string | { label: string; needs: PartNeeds })[];
}

export function newService(
  { name, parts }: Pick<ServiceTemplate, "name" | "parts">,
  nextId: () => string,
): Service {
  return {
    id: "",
    name,
    items: parts.map((part) => ({
      id: nextId(),
      ...(typeof part === "string" ? { label: part } : part),
      content: null,
    })),
  };
}

const LONGEST_NAME = 200;

/** The name with the date of the next worship day, in place of the date it may have. */
export function nameForDay(name: string, weekday: number, today: Date): string {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  day.setDate(day.getDate() + ((weekday - day.getDay() + 7) % 7));
  const write = (date: Date) => date.toLocaleDateString("en", { month: "short", day: "numeric" });
  const months = Array.from({ length: 12 }, (_, month) => write(new Date(2026, month, 1)));
  const isDate = (text: string) => months.some((first) => first === text.replace(/ \d+$/, " 1"));
  const [end = "", ...start] = name.split(", ").toReversed();
  const bare = start.length > 0 && isDate(end) ? start.toReversed().join(", ") : name;
  const date = `, ${write(day)}`;
  return `${bare.slice(0, LONGEST_NAME - date.length)}${date}`;
}

/** The same parts for another day. They are other parts, so what was live stays with the old ones. */
export function serviceAgain(service: Service, name: string, nextId: () => string): Service {
  return { id: "", name, items: service.items.map((item) => ({ ...item, id: nextId() })) };
}

/** The order alone. Parts without a name go, because nothing is left of them. */
export function withoutContent(service: Service): Service {
  const items = service.items
    .filter(({ label }) => label.trim() !== "")
    .map((item) => ({ ...item, content: null }));
  return { ...service, items };
}

/** Fills the chosen part when it is empty. Otherwise it comes right after it, or last. */
export function addToService(
  service: Service,
  content: ServiceContent,
  chosen: string | null,
  nextId: () => string,
): { service: Service; id: string } {
  const at = service.items.findIndex(({ id }) => id === chosen);
  const item = service.items[at];
  if (item && !item.content) {
    return { service: changeItem(service, item.id, { content }), id: item.id };
  }
  const id = nextId();
  const place = item ? at + 1 : service.items.length;
  const items = service.items.toSpliced(place, 0, { id, label: "", content });
  return { service: { ...service, items }, id };
}

export function changeItem(
  service: Service,
  id: string,
  part: Partial<Omit<ServiceItem, "id">>,
): Service {
  return {
    ...service,
    items: service.items.map((item) => (item.id === id ? { ...item, ...part } : item)),
  };
}

/** Moves a part, so that it ends up at this place in the list. */
export function moveItem(service: Service, id: string, place: number): Service {
  const items = moveItemTo(service.items, id, place);
  return items === service.items ? service : { ...service, items };
}

export function moveItemTo<Item extends { id: string }>(
  items: Item[],
  id: string,
  place: number,
): Item[] {
  const item = items.find((one) => one.id === id);
  if (!item) return items;
  const others = items.filter((one) => one !== item);
  return others.toSpliced(Math.min(Math.max(place, 0), others.length), 0, item);
}

export function removeItem(service: Service, id: string): Service {
  return { ...service, items: service.items.filter((item) => item.id !== id) };
}

/** The part after this one, the first part when none is chosen, or null at the end. */
export function itemAfter(service: Service, id: string | null): ServiceItem | null {
  return service.items[service.items.findIndex((item) => item.id === id) + 1] ?? null;
}

export const chapterItemId = (bible: string, book: string, chapter: number) =>
  `bible:${bible}:${book}:${chapter}`;

/** Whether this is what a deck was made from. The version of the Bible may differ. */
export function showsContent(content: ServiceContent | null, itemId: string): boolean {
  if (content?.kind === "song") return itemId === content.song;
  if (content?.kind === "slides") return itemId === presentationItemId(content.slides);
  if (content?.kind !== "bible") return false;
  const [kind, , book, chapter] = itemId.split(":");
  return kind === "bible" && book === content.book && Number(chapter) === content.chapter;
}
