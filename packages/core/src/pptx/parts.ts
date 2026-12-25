import type { Xml } from "./xml";
import { all, parseXml } from "./xml";
import type { Zip } from "./zip";

export interface Relation {
  /** The last word of its type, such as image or slideLayout. */
  type: string;
  /** The part that it points to. For something outside of the file, the address as it stands. */
  target: string;
  isOutside: boolean;
}
export type Relations = Map<string, Relation>;

export interface Parts {
  xml: (path: string) => Promise<Xml | null>;
  /** What a part of the file points to. The key is what the XML calls it. */
  relations: (path: string) => Promise<Relations>;
}

/** Works out ../media/image1.png beside ppt/slides/slide1.xml. It never leaves the file. */
export function resolvePath(from: string, target: string): string {
  const steps = target.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const step of target.split("/")) {
    if (step === "..") steps.pop();
    else if (step !== "" && step !== ".") steps.push(step);
  }
  return steps.join("/");
}

export function openParts(zip: Zip): Parts {
  // Every slide asks for the same layout and master.
  const read = new Map<string, Promise<Xml | null>>();
  const xml = (path: string) => {
    const known = read.get(path);
    if (known) return known;
    const next = zip.text(path).then((text) => (text === null ? null : parseXml(text)));
    read.set(path, next);
    return next;
  };
  const relations = async (path: string): Promise<Relations> => {
    const cut = path.lastIndexOf("/") + 1;
    const list = await xml(`${path.slice(0, cut)}_rels/${path.slice(cut)}.rels`);
    return new Map(
      all(list ?? undefined, "Relationship").map(({ attributes }) => {
        const { Id = "", Type = "", Target = "", TargetMode } = attributes;
        const isOutside = TargetMode === "External";
        const target = isOutside ? Target : resolvePath(path, Target);
        return [Id, { type: Type.slice(Type.lastIndexOf("/") + 1), target, isOutside }];
      }),
    );
  };
  return { xml, relations };
}

export const relationOf = (relations: Relations, type: string): Relation | undefined =>
  [...relations.values()].find((one) => one.type === type && !one.isOutside);
