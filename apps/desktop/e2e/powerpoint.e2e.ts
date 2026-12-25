import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { at, fileOf, line, shape } from "../../../packages/core/src/pptx/testing";
import type { TestSlide } from "../../../packages/core/src/pptx/testing";
import { accessibilityProblems, openOutput, stop, test } from "./app";
import {
  button,
  canvas,
  notes,
  objects,
  pageOf,
  pictureFile,
  slideItems,
  tab,
  write,
} from "./slideEditor";

async function choose(page: Page, path: string): Promise<void> {
  const window = page.waitForEvent("filechooser");
  await button(page, "Open a PowerPoint file").click();
  await (await window).setFiles(path);
}

const title = (text: string) => shape({ id: 2, place: '<p:ph type="title"/>', text: line(text) });
const points = shape({ id: 3, place: '<p:ph idx="1"/>', text: line("Faith") + line("Hope") });
const chart =
  "<p:graphicFrame><a:graphic><a:graphicData><c:chart/></a:graphicData></a:graphic></p:graphicFrame>";
const picture = `<p:pic><p:nvPicPr><p:cNvPr id="5"/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="pic"/></p:blipFill><p:spPr>${at(600, 200, 300, 200)}</p:spPr></p:pic>`;

test("a PowerPoint file opens as slides, says what is missing, and stays", async ({
  launch,
}, info) => {
  const app = await launch();
  const { operator } = app;
  const png = await pictureFile(operator, info.outputPath("a.png"), "red");
  const slides: TestSlide[] = [
    {
      shapes: title("Grace for today") + points + picture,
      notes: line("Speak slowly"),
      relations: { pic: ["image", "../media/a.png"] },
    },
    { shapes: title("Numbers") + chart },
  ];
  const file = await fileOf({
    slides,
    parts: { "ppt/media/a.png": new Uint8Array(readFileSync(png)) },
  });
  const path = info.outputPath("Sunday_sermon.pptx");
  writeFileSync(path, new Uint8Array(await file.arrayBuffer()));

  await button(operator, "New slides").click();
  await choose(operator, path);
  const report = operator.getByRole("dialog", { name: "Your slides are open" });
  await expect(report.getByRole("listitem")).toHaveText(/^Charts\..*Slide 2$/);
  expect(await accessibilityProblems(operator)).toEqual([]);
  await button(operator, "OK").click();
  await expect(operator.getByLabel("Name", { exact: true })).toHaveValue("Sunday sermon");
  await expect(slideItems(operator)).toHaveCount(2);
  await expect(notes(operator)).toHaveValue("Speak slowly");
  await expect(objects(operator).filter({ hasText: "Grace for today" })).toBeVisible();

  const output = await openOutput(app);
  await button(operator, "Go Live with notes").click();
  await expect(pageOf(output)).toContainText("Grace for today");
  await expect(pageOf(output)).not.toContainText("Speak slowly");
  const shown = pageOf(output).locator("img");
  await expect
    .poll(async () => shown.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBe(320);

  await stop(app.electron);
  const again = await launch();
  await again.operator.getByLabel("Search songs and the Bible").fill("sunday sermon");
  await expect(again.operator.getByRole("option", { name: /Sunday sermon/ })).toBeVisible();
});

test("a file that cannot be opened says why, and nothing is lost", async ({ launch }, info) => {
  const { operator } = await launch();
  const put = (name: string, bytes: Uint8Array | string) => {
    const path = join(info.outputPath(), name);
    writeFileSync(path, bytes);
    return path;
  };
  await button(operator, "New slides").click();
  await choose(operator, put("old.ppt", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0])));
  await expect(operator.getByRole("alert")).toContainText("older than PowerPoint 2007");
  await choose(operator, put("broken.pptx", "not a presentation"));
  await expect(operator.getByRole("alert")).toContainText("damaged");
  const empty = await fileOf({ slides: [] });
  await choose(operator, put("empty.pptx", new Uint8Array(await empty.arrayBuffer())));
  await expect(operator.getByRole("alert")).toContainText("no slides");
  await expect(operator.getByRole("button", { name: /^Blank/ })).toBeVisible();
});

test("slides are saved as a PowerPoint file that opens again", async ({ launch }, info) => {
  const { operator, electron } = await launch();
  const path = info.outputPath("saved.pptx");
  await electron.evaluate(({ dialog }, filePath) => {
    dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath });
  }, path);
  await button(operator, "New slides").click();
  await operator.getByRole("button", { name: /^Baptism/ }).click();
  await button(operator, "Use this template").click();
  await write(operator, "The date, and the name of your church", "Sabbath, 10:00");
  const count = await slideItems(operator).count();
  await tab(operator, "File");
  await button(operator, "Save a Copy as a PowerPoint file").click();
  await expect(operator.getByText("The PowerPoint file is saved.")).toBeVisible();

  await choose(operator, path);
  await expect(operator.getByLabel("Name", { exact: true })).toHaveValue("saved");
  await expect(operator.getByRole("dialog")).toHaveCount(0);
  await expect(slideItems(operator)).toHaveCount(count);
  await expect(objects(operator).filter({ hasText: "Sabbath, 10:00" })).toBeVisible();
  await expect(canvas(operator).locator(".page-picture, .backdrop img")).toBeVisible();
  // What the empty places ask for is not in the file.
  await expect(slideItems(operator).nth(1)).not.toContainText("Click to add");
});
