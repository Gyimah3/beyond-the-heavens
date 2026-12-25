import { describe, expect, test } from "vitest";
import { builtInThemes, plainLook } from "../theme";
import type { Layout } from "../presentation";
import { designOf } from "./designs";
import { wideSize } from "./model";
import { fromOldSlide } from "./old";
import type { DrawnBox, DrawnPicture } from "./page";
import { drawPage } from "./page";

const design = designOf(builtInThemes[0]!);
const old = (layout: Layout, heading: string, text: string, picture?: string) => ({
  id: "old",
  layout,
  heading,
  text,
  ...(picture && { picture }),
});
const shown = (slide: ReturnType<typeof old>, look = design.look) =>
  drawPage(fromOldSlide(slide), { ...design, look }, wideSize).objects;
const wordsOf = (object: unknown) =>
  (object as DrawnBox).text!.paragraphs.map(({ runs }) => runs.map(({ text }) => text).join(""));

describe("slides from before there was a canvas", () => {
  test("show the same things as before", () => {
    const all = (layout: Layout) => {
      return shown(old(layout, "Grace", "- For all\nand now", "x.webp")).map((object) =>
        object.kind === "picture" ? object.picture : wordsOf(object),
      );
    };
    expect(all("title")).toEqual([["Grace"], ["For all", "and now"]]);
    expect(all("points")).toEqual([["Grace"], ["For all", "and now"]]);
    expect(all("picture")).toEqual(["x.webp", ["For all", "and now"]]);
    expect(all("side")).toEqual(["x.webp", ["Grace"], ["For all", "and now"]]);
  });

  test("keep what was not shown, as hidden objects", () => {
    const hidden = (layout: Layout) =>
      fromOldSlide(old(layout, "Grace", "For all", "x.webp")).objects.filter((one) => one.hidden);
    expect(hidden("title")).toMatchObject([{ kind: "picture", picture: "x.webp" }]);
    expect(hidden("points")).toMatchObject([{ kind: "picture", picture: "x.webp" }]);
    expect(hidden("picture")).toMatchObject([
      { kind: "box", words: [{ runs: [{ text: "Grace" }] }] },
    ]);
    expect(hidden("side")).toEqual([]);
  });

  test("keep their places, sizes and alignment", () => {
    const [heading, text] = shown(old("points", "Grace", "- For all")) as DrawnBox[];
    expect(heading!.frame).toEqual({ x: 67.2, y: 43.2, width: 825.6, height: 108 });
    expect(heading!.text!.paragraphs[0]!.align).toBe("left");
    expect(heading!.text!.paragraphs[0]!.runs[0]!.size).toBeCloseTo(56.7);
    expect(text!.text!.paragraphs[0]).toMatchObject({ marker: "•", align: "left" });
    const [plain] = shown(old("points", "", "For all")) as DrawnBox[];
    expect(plain!.text).toMatchObject({ anchor: "middle", paragraphs: [{ align: "center" }] });
    const [picture] = shown(old("picture", "", "", "x.webp")) as DrawnPicture[];
    expect(picture!.frame.height).toBe(540);
  });

  test("follow the look that they had: size, place and capitals", () => {
    const look = { ...plainLook, size: 60, place: "top" as const, capitals: true };
    const [text] = shown(old("points", "", "For all"), look) as DrawnBox[];
    expect(text!.text).toMatchObject({ after: 0.6, anchor: "top" });
    expect(text!.text!.paragraphs[0]!.runs[0]).toMatchObject({ size: 43.2, capitals: true });
    const [large] = shown(old("points", "", "For all"), { ...look, size: 120 }) as DrawnBox[];
    expect(large!.text!.paragraphs[0]!.runs[0]!.size).toBeCloseTo(51.84);
  });

  test("an empty one becomes a new slide with places to fill", () => {
    const slide = fromOldSlide(old("title", " ", ""));
    expect(slide).toMatchObject({ id: "old", layout: "title" });
    expect(slide.objects.map(({ slot }) => slot)).toEqual(["title", "subtitle"]);
  });

  test("a heading that starts with a dash stays as it is", () => {
    expect(wordsOf(shown(old("title", "- 7 -", ""))[0])).toEqual(["- 7 -"]);
  });
});
