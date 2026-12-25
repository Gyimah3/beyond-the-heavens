import { FileProblem } from "./zip";

export interface Xml {
  /** Without its prefix, because programs may choose that freely. */
  name: string;
  /** With the prefix, because r:id and id are different things. */
  attributes: Record<string, string>;
  children: Xml[];
  text: string;
}

const MOST_ELEMENTS = 2_000_000;
/** Groups in groups in groups. PowerPoint itself stays far below. */
const DEEPEST = 200;

const plain: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const damaged = () => new FileProblem("damaged");

function decode(text: string): string {
  if (!text.includes("&")) return text;
  return text.replace(
    /&(?:#x([\da-f]{1,6})|#(\d{1,7})|(\w{1,8}));/gi,
    (_all, hex, number, name) => {
      if (name) {
        const known = plain[name as string];
        // Our own five are all that a presentation needs. Others could grow or read files.
        if (known === undefined) throw damaged();
        return known;
      }
      const code = hex ? parseInt(hex as string, 16) : Number(number);
      return code > 0x10_ff_ff ? "" : String.fromCodePoint(code);
    },
  );
}

const TAG = /<(\/?)([\w.:-]+)((?:\s+[\w.:-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/y;
const ATTRIBUTE = /([\w.:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Reads what Office writes. Anything clever, such as a document type, is refused. */
export function parseXml(source: string, mostElements = MOST_ELEMENTS): Xml {
  const holder: Xml = { name: "", attributes: {}, children: [], text: "" };
  const open = [holder];
  let count = 0;
  let at = source.startsWith("\uFEFF") ? 1 : 0;
  const skipTo = (end: string) => {
    const found = source.indexOf(end, at);
    if (found === -1) throw damaged();
    const inside = source.slice(at, found);
    at = found + end.length;
    return inside;
  };
  while (at < source.length) {
    const parent = open.at(-1)!;
    if (source[at] !== "<") {
      const next = source.indexOf("<", at);
      const end = next === -1 ? source.length : next;
      parent.text += decode(source.slice(at, end));
      at = end;
      continue;
    }
    if (source.startsWith("<?", at)) {
      skipTo("?>");
      continue;
    }
    if (source.startsWith("<!--", at)) {
      skipTo("-->");
      continue;
    }
    if (source.startsWith("<![CDATA[", at)) {
      at += 9;
      parent.text += skipTo("]]>");
      continue;
    }
    TAG.lastIndex = at;
    const [tag, isEnd, fullName, attributes = "", isWhole] = TAG.exec(source) ?? [];
    if (tag === undefined) throw damaged();
    at += tag.length;
    const name = fullName!.slice(fullName!.indexOf(":") + 1);
    if (isEnd) {
      if (open.length === 1 || parent.name !== name) throw damaged();
      open.pop();
      continue;
    }
    count += 1;
    if (count > mostElements) throw new FileProblem("large");
    const element: Xml = { name, attributes: {}, children: [], text: "" };
    for (const [, key, double, single] of attributes.matchAll(ATTRIBUTE)) {
      if (!key!.startsWith("xmlns")) element.attributes[key!] = decode(double ?? single!);
    }
    parent.children.push(element);
    if (!isWhole) open.push(element);
    if (open.length > DEEPEST) throw damaged();
  }
  const [root, second] = holder.children;
  if (!root || second || open.length > 1 || holder.text.trim() !== "") throw damaged();
  return root;
}

export const child = (of: Xml | undefined, name: string): Xml | undefined =>
  of?.children.find((one) => one.name === name);

export const all = (of: Xml | undefined, name: string): Xml[] =>
  of?.children.filter((one) => one.name === name) ?? [];

/** Goes down one name after the other. */
export const find = (of: Xml | undefined, ...path: string[]): Xml | undefined =>
  path.reduce(child, of);

export const textOfXml = (of: Xml | undefined): string => of?.text ?? "";

// eslint-disable-next-line no-control-regex -- XML has no way to write these
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;

export const escapeXml = (text: string): string =>
  text
    .replace(FORBIDDEN, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
