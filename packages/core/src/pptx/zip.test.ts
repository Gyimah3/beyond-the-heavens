import { describe, expect, test } from "vitest";
import { openZip, writeZip } from "./zip";

const text = (value: string) => new TextEncoder().encode(value);
const pack = async (files: Record<string, string>) => new Blob([await writeZip(files)]);
const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

/** Writes a number over a field of the first entry in the list at the end. */
async function withField(blob: Blob, offset: number, value: number): Promise<Blob> {
  const bytes = await bytesOf(blob);
  const view = new DataView(bytes.buffer);
  let at = 0;
  while (view.getUint32(at, true) !== 0x02_01_4b_50) at += 1;
  view.setUint32(at + offset, value, true);
  return new Blob([bytes]);
}

test("what is packed can be read again, also large and with other letters", async () => {
  const long = "Grace and peace. ".repeat(5000);
  const zip = await openZip(await pack({ "a/é.xml": long, "b.xml": "" }));
  expect([...zip.names]).toEqual(["a/é.xml", "b.xml"]);
  expect(await zip.text("a/é.xml")).toBe(long);
  expect(await zip.text("b.xml")).toBe("");
  expect(await zip.text("c.xml")).toBeNull();
});

test("bytes stay as they are", async () => {
  const picture = new Uint8Array([0, 255, 1, 254, 80, 75]);
  const zip = await openZip(new Blob([await writeZip({ "p.png": picture })]));
  expect(await bytesOf((await zip.file("p.png"))!)).toEqual(picture);
});

describe("files that mean harm or are damaged", () => {
  test("something that is no ZIP", async () => {
    await expect(openZip(new Blob([text("hello")]))).rejects.toThrow("damaged");
    await expect(openZip(new Blob([]))).rejects.toThrow("damaged");
  });

  test("the first half of a file", async () => {
    const whole = await pack({ "a.xml": "x".repeat(4000), "b.xml": "y" });
    await expect(openZip(whole.slice(0, whole.size / 2))).rejects.toThrow("damaged");
  });

  test("a part that becomes far larger than it says", async () => {
    // It says 10 bytes, and unpacks to five million.
    const bomb = await withField(await pack({ "a.xml": "0".repeat(5_000_000) }), 24, 10);
    const zip = await openZip(bomb);
    await expect(zip.text("a.xml")).rejects.toThrow("damaged");
  });

  test("a part that says it is larger than we allow", async () => {
    const zip = await openZip(await pack({ "a.xml": "0".repeat(2000) }), { part: 1000 });
    await expect(zip.text("a.xml")).rejects.toThrow("large");
  });

  test("many parts that are too much together", async () => {
    const files = Object.fromEntries(
      Array.from({ length: 5 }, (_, i) => [`${i}`, "0".repeat(400)]),
    );
    const zip = await openZip(await pack(files), { all: 1000 });
    await zip.text("0");
    await zip.text("1");
    await expect(zip.text("2")).rejects.toThrow("large");
  });

  test("too many parts", async () => {
    await expect(openZip(await pack({ a: "", b: "", c: "" }), { entries: 2 })).rejects.toThrow(
      "large",
    );
  });

  test("a part that lies outside the file", async () => {
    const zip = await openZip(await withField(await pack({ "a.xml": "abc" }), 42, 90_000_000));
    await expect(zip.text("a.xml")).rejects.toThrow("damaged");
  });

  test("broken bytes inside", async () => {
    const bytes = await bytesOf(await pack({ "a.xml": "Grace ".repeat(500) }));
    bytes.fill(255, 40, 50);
    const zip = await openZip(new Blob([bytes]));
    await expect(zip.text("a.xml")).rejects.toThrow("damaged");
  });

  test("a way of packing that nobody uses", async () => {
    const zip = await openZip(await withField(await pack({ "a.xml": "abc" }), 8, 99 << 16));
    await expect(zip.text("a.xml")).rejects.toThrow("damaged");
  });
});
