import { presentationItemId } from "./presentation";

/** What a part of a service shows to the church. */
export type ServiceContent =
  | { kind: "song"; song: string; title: string }
  | { kind: "bible"; bible: string; book: string; chapter: number; verse: number; title: string }
  | { kind: "slides"; slides: string; title: string }
  | { kind: "text"; text: string; title: string };

export interface ServiceItem {
  id: string;
  /** What happens, such as Opening hymn. Empty when the content says enough. */
  label: string;
  /** Null for a part that needs nothing on the screen, or has nothing yet. */
  content: ServiceContent | null;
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
  changedAt: string;
}

export interface ServiceTemplate {
  id: string;
  name: string;
  parts: string[];
}

export function newService(
  { name, parts }: Pick<ServiceTemplate, "name" | "parts">,
  nextId: () => string,
): Service {
  return {
    id: "",
    name,
    items: parts.map((label) => ({ id: nextId(), label, content: null })),
  };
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
