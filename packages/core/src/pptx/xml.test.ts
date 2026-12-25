import { describe, expect, test } from "vitest";
import { all, child, escapeXml, find, parseXml, textOfXml } from "./xml";

test("elements, attributes and text come out, with names without their prefix", () => {
  const root = parseXml(
    `<?xml version="1.0" encoding="UTF-8"?><!-- hi --><a:p xmlns:a="x"><a:r r:id='rId1' b="1 &lt; 2"><a:t>Grace &amp; peace &#x41;&#66;</a:t></a:r><a:br/></a:p>`,
  );
  expect(root.name).toBe("p");
  const run = child(root, "r")!;
  expect(run.attributes).toEqual({ "r:id": "rId1", b: "1 < 2" });
  expect(textOfXml(child(run, "t"))).toBe("Grace & peace AB");
  expect(root.children.map(({ name }) => name)).toEqual(["r", "br"]);
});

test("spaces inside words stay", () => {
  expect(textOfXml(parseXml("<t> a  b </t>"))).toBe(" a  b ");
  expect(textOfXml(parseXml("<t><![CDATA[<b> & c]]></t>"))).toBe("<b> & c");
});

test("a deep element can be found by its path", () => {
  const root = parseXml("<a><b><c x='1'/><c x='2'/></b></a>");
  expect(find(root, "b", "c")!.attributes).toEqual({ x: "1" });
  expect(find(root, "b", "d", "c")).toBeUndefined();
  expect(all(find(root, "b"), "c")).toHaveLength(2);
  expect(all(undefined, "c")).toEqual([]);
});

describe("what is refused", () => {
  test.each([
    ["an entity that grows", '<!DOCTYPE a [<!ENTITY b "bb"><!ENTITY c "&b;&b;">]><a>&c;</a>'],
    [
      "a file from this computer",
      '<!DOCTYPE a [<!ENTITY b SYSTEM "file:///etc/passwd">]><a>&b;</a>',
    ],
    ["an entity that nobody explained", "<a>&nbsp;</a>"],
    ["an element that never ends", "<a><b></a>"],
    ["nothing", ""],
    ["only words", "hello"],
    ["the first half", "<a><b x='1"],
    ["two roots", "<a/><b/>"],
    ["elements inside each other without end", "<a>".repeat(5000)],
  ])("%s", (_name, xml) => {
    expect(() => parseXml(xml)).toThrow("damaged");
  });

  test("more elements than a slide can have", () => {
    expect(() => parseXml(`<a>${"<b/>".repeat(50)}</a>`, 20)).toThrow("large");
  });
});

test("a long attribute without an end does not stop the app", () => {
  const start = performance.now();
  expect(() => parseXml(`<a ${"x ".repeat(200_000)}`)).toThrow("damaged");
  expect(performance.now() - start).toBeLessThan(1000);
});

test("words are safe inside XML", () => {
  const words = `<b a="1">&'\u0001`;
  expect(textOfXml(parseXml(`<t a="${escapeXml(words)}">${escapeXml(words)}</t>`))).toBe(
    `<b a="1">&'`,
  );
});
