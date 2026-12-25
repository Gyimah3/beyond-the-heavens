import { expect } from "@playwright/test";
import { accessibilityProblems, openOutput, test } from "./app";
import {
  beginSlides,
  button,
  canvas,
  notes,
  objects,
  pageOf,
  slideItems,
  tab,
  write,
} from "./slideEditor";

test("the church sees the slide, and never the notes, the prompts or the marks", async ({
  launch,
}) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await beginSlides(operator, "Sermon");
  await write(operator, "Click to add a title", "Grace");
  await notes(operator).fill("Tell about the bridge");
  await operator.keyboard.press("ControlOrMeta+m");
  await write(operator, "Click to add a title", "Hope");
  await operator.keyboard.press("F5");
  await expect(pageOf(output)).toHaveText("Grace");
  await expect(operator.getByTestId("speaker-notes")).toHaveText("Tell about the bridge");
  await expect(operator.getByTestId("next")).toContainText("Hope");
  expect(await accessibilityProblems(operator)).toEqual([]);
  // The empty subtitle, its prompt and the selection are nowhere, also not hidden in the page.
  const source = await output.content();
  for (const secret of ["Tell about", "Click to add", "canvas", "contenteditable"]) {
    expect(source).not.toContain(secret);
  }
  await operator.keyboard.press("PageDown");
  await expect(pageOf(output)).toHaveText("Hope");
  await operator.keyboard.press("ArrowLeft");
  await expect(pageOf(output)).toHaveText("Grace");
  await operator.keyboard.press("b");
  await expect(button(operator, "Black")).toHaveAttribute("aria-pressed", "true");
  await button(operator, "Black").click();
  // Escape goes back to the work. The church keeps its slide.
  await operator.keyboard.press("Escape");
  await expect(canvas(operator)).toBeVisible();
  await expect(pageOf(output)).toHaveText("Grace");
});

test("editing never changes what is live until it is shown again", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await beginSlides(operator, "News");
  await write(operator, "Click to add a title", "Potluck");
  await operator.keyboard.press("Shift+F5");
  await expect(pageOf(output)).toHaveText("Potluck");
  await operator.keyboard.press("Escape");
  await canvas(operator).getByText("Potluck").click();
  await operator.keyboard.press("End");
  await operator.keyboard.type(" at one b c l");
  await expect(objects(operator).first()).toHaveText("Potluck at one b c l");
  await expect(button(operator, "Show changes")).toBeVisible();
  await expect(pageOf(output)).toHaveText("Potluck");
  await button(operator, "Show changes").click();
  await expect(pageOf(output)).toHaveText("Potluck at one b c l");
  await expect(button(operator, "Show changes")).toHaveCount(0);
});

test("points come one by one, and hidden slides are passed by", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await beginSlides(operator, "Steps");
  await button(operator, "Layout").click();
  await button(operator, "Title and Content").click();
  await write(operator, "Click to add text", "Faith");
  await operator.keyboard.press("Enter");
  await operator.keyboard.type("Hope");
  await tab(operator, "Animations");
  await button(operator, "Appear").click();
  await button(operator, "By Paragraph").click();
  for (const name of ["Hidden", "End"]) {
    await operator.keyboard.press("ControlOrMeta+m");
    await write(operator, "Click to add a title", name);
  }
  await slideItems(operator).nth(1).click();
  await tab(operator, "Slide Show");
  await button(operator, "Hide Slide").click();
  await button(operator, "From Beginning").click();
  const point = (words: string) => pageOf(output).getByText(words);
  await expect(point("Faith")).toBeHidden();
  await operator.keyboard.press("ArrowRight");
  await expect(point("Faith")).toBeVisible();
  await expect(point("Hope")).toBeHidden();
  // Another key each time, because the same one twice this fast is a clicker that bounces.
  await operator.keyboard.press("PageDown");
  await expect(point("Hope")).toBeVisible();
  await operator.keyboard.press("Space");
  await expect(pageOf(output)).toHaveText("End");
  await operator.keyboard.press("ArrowLeft");
  await expect(point("Hope")).toBeVisible();
});
