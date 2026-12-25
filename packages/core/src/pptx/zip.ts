/** A file that cannot be read, and why. */
export class FileProblem extends Error {
  constructor(readonly reason: "damaged" | "large" | "old" | "other") {
    super(reason);
  }
}

interface Entry {
  /** 0 is not packed, 8 is Deflate. */
  method: number;
  packed: number;
  size: number;
  start: number;
}

export interface ZipLimits {
  entries: number;
  /** The largest part that is read into memory. */
  part: number;
  /** All that is read into memory. */
  all: number;
}

const usualLimits: ZipLimits = { entries: 20_000, part: 60_000_000, all: 400_000_000 };
const END = 0x06_05_4b_50;
const LISTED = 0x02_01_4b_50;
const LOCAL = 0x04_03_4b_50;
/** The end of a ZIP, with the longest comment that it may have. */
const LONGEST_END = 22 + 65_535;
/** Pictures are kept on disk later. Only one at a time is in memory. */
const LARGEST_FILE = 1_000_000_000;

export interface Zip {
  names: ReadonlySet<string>;
  text: (name: string) => Promise<string | null>;
  file: (name: string) => Promise<Blob | null>;
}

const damaged = () => new FileProblem("damaged");
const viewOf = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/**
 * Reads only the list. The parts are read when they are asked for, so a long video costs nothing.
 * Names are only names here: they never become a path on this computer.
 */
export async function openZip(file: Blob, limits: Partial<ZipLimits> = {}): Promise<Zip> {
  const { entries: mostEntries, part, all } = { ...usualLimits, ...limits };
  const entries = await readList(file, mostEntries);
  let used = 0;
  const open = async (name: string, largest: number): Promise<Blob | null> => {
    const entry = entries.get(name);
    if (!entry) return null;
    if (entry.size > largest) throw new FileProblem("large");
    return unpack(file, entry);
  };
  return {
    names: new Set(entries.keys()),
    text: async (name) => {
      const blob = await open(name, part);
      if (!blob) return null;
      used += blob.size;
      if (used > all) throw new FileProblem("large");
      return blob.text();
    },
    file: (name) => open(name, LARGEST_FILE),
  };
}

async function readList(file: Blob, mostEntries: number): Promise<Map<string, Entry>> {
  const tail = await viewOf(file.slice(Math.max(file.size - LONGEST_END, 0)));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end -= 1;
  if (end < 0) throw damaged();
  const count = tail.getUint16(end + 10, true);
  if (count > mostEntries) throw new FileProblem("large");
  const start = tail.getUint32(end + 16, true);
  const list = await viewOf(file.slice(start, start + tail.getUint32(end + 12, true)));
  const names = new TextDecoder();
  const entries = new Map<string, Entry>();
  let at = 0;
  for (let index = 0; index < count; index += 1) {
    if (at + 46 > list.byteLength || list.getUint32(at, true) !== LISTED) throw damaged();
    const length = list.getUint16(at + 28, true);
    if (at + 46 + length > list.byteLength) throw damaged();
    const name = names.decode(new Uint8Array(list.buffer, at + 46, length)).replaceAll("\\", "/");
    // Of two parts with one name, all programs would have to agree which one counts.
    if (!entries.has(name)) {
      entries.set(name, {
        method: list.getUint16(at + 10, true),
        packed: list.getUint32(at + 20, true),
        size: list.getUint32(at + 24, true),
        start: list.getUint32(at + 42, true),
      });
    }
    at += 46 + length + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }
  return entries;
}

async function unpack(file: Blob, { method, packed, size, start }: Entry): Promise<Blob> {
  const head = await viewOf(file.slice(start, start + 30));
  if (head.byteLength < 30 || head.getUint32(0, true) !== LOCAL) throw damaged();
  const from = start + 30 + head.getUint16(26, true) + head.getUint16(28, true);
  const body = file.slice(from, from + packed);
  if (body.size !== packed) throw damaged();
  if (method === 0) return body;
  if (method !== 8) throw damaged();
  const reader = body.stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const pieces: Uint8Array<ArrayBuffer>[] = [];
  let got = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      got += value.length;
      // A small file can hold terabytes. What it said before is all that it gets.
      if (got > size) break;
      pieces.push(value);
    }
  } catch {
    throw damaged();
  }
  if (got !== size) {
    await reader.cancel().catch(() => {});
    throw damaged();
  }
  return new Blob(pieces);
}

const table = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1)
    value = value & 1 ? (value >>> 1) ^ 0xed_b8_83_20 : value >>> 1;
  return value;
});

function checksum(bytes: Uint8Array): number {
  let value = 0xff_ff_ff_ff;
  for (const byte of bytes) value = table[(value ^ byte) & 255]! ^ (value >>> 8);
  return ~value >>> 0;
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Text is packed. Pictures are packed already, so they go in as they are. */
export async function writeZip(
  files: Record<string, string | Uint8Array<ArrayBuffer>>,
): Promise<Uint8Array<ArrayBuffer>> {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const list: Uint8Array<ArrayBuffer>[] = [];
  let position = 0;
  for (const [path, content] of Object.entries(files)) {
    const name = encoder.encode(path);
    const plain = typeof content === "string" ? encoder.encode(content) : content;
    const isText = typeof content === "string";
    const body = isText ? await deflate(plain) : plain;
    // Both headers share these: version, UTF-8 names, method, time and date (1980), sizes.
    const shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true);
    shared.setUint16(2, 0x08_00, true);
    shared.setUint16(4, isText ? 8 : 0, true);
    shared.setUint16(8, 0x21, true);
    shared.setUint32(10, checksum(plain), true);
    shared.setUint32(14, body.length, true);
    shared.setUint32(18, plain.length, true);
    shared.setUint16(22, name.length, true);
    const same = new Uint8Array(shared.buffer);
    const local = new Uint8Array(30);
    new DataView(local.buffer).setUint32(0, LOCAL, true);
    local.set(same, 4);
    const listed = new Uint8Array(46);
    const view = new DataView(listed.buffer);
    view.setUint32(0, LISTED, true);
    view.setUint16(4, 20, true);
    listed.set(same, 6);
    view.setUint32(42, position, true);
    parts.push(local, name, body);
    list.push(listed, name);
    position += local.length + name.length + body.length;
  }
  const count = Object.keys(files).length;
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, END, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(
    12,
    list.reduce((sum, { length }) => sum + length, 0),
    true,
  );
  end.setUint32(16, position, true);
  return new Uint8Array(
    await new Blob([...parts, ...list, new Uint8Array(end.buffer)]).arrayBuffer(),
  );
}
