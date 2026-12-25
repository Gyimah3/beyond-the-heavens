import { expect, test } from "vitest";
import { slidesFromTemplate, withExamples } from "./templates";
import type { SlideTemplate } from "./templates";
import { builtInDesigns } from "./designs";
import { wideSize } from "./model";
import { drawPage, slideLines, titleOf } from "./page";
import { counter } from "./testing";

const template: SlideTemplate = {
  id: "sermon",
  name: "Sermon",
  about: "",
  designs: ["design:daybreak"],
  slides: [
    {
      layout: "title",
      words: { title: "This week" },
      hints: { subtitle: "The date" },
      notes: "Pray.",
    },
    { layout: "content", hints: { title: "Points", body: "One\nTwo" }, byPoint: true },
    {
      layout: "heading",
      words: { title: "Today" },
      table: [
        ["Time", "What"],
        ["", "Songs"],
      ],
    },
  ],
};
const make = () => slidesFromTemplate(template, counter());

test("a template becomes slides with words that stay and hints that never reach the church", () => {
  const [first, second] = make();
  expect(first).toMatchObject({ layout: "title", notes: "Pray.", transition: { kind: "fade" } });
  expect(slideLines(first!)).toEqual(["This week"]);
  expect(slideLines(second!)).toEqual([]);
  const page = drawPage(second!, builtInDesigns[0]!, wideSize);
  expect(JSON.stringify(page)).not.toContain("Points");
  const prompt = (object: { prompt?: string }) => object.prompt ?? "";
  expect(JSON.stringify(drawPage(second!, builtInDesigns[0]!, wideSize, { prompt }))).toContain(
    "Two",
  );
});

test("points come one after the other where the template says so", () => {
  const [first, second] = make();
  const body = second!.objects.find(({ slot }) => slot === "body")!;
  expect(first!.builds).toBeUndefined();
  expect(second!.builds).toEqual([{ object: body.id, effect: "fade", byPoint: true }]);
});

test("a table lies on the slide with its words", () => {
  const table = make()[2]!.objects.at(-1)!;
  expect(table).toMatchObject({ kind: "table", header: true, columns: [1, 2] });
  expect(slideLines(make()[2]!)).toEqual(["Today", "Time", "What", "Songs"]);
});

test("the gallery shows the hints as if someone had written them", () => {
  const shown = withExamples(make());
  expect(titleOf(shown[1]!)).toBe("Points");
  expect(slideLines(shown[1]!)).toEqual(["Points", "One", "Two"]);
  expect(slideLines(shown[0]!)).toEqual(["This week", "The date"]);
});

test("every object has an id of its own", () => {
  const ids = make().flatMap(({ id, objects }) => [id, ...objects.map((one) => one.id)]);
  expect(new Set(ids).size).toBe(ids.length);
});
