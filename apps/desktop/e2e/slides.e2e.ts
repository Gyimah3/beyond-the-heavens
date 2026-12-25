import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { accessibilityProblems, stop, test } from "./app";
import {
  beginSlides,
  button,
  canvas,
  chooseInMenu,
  drag,
  frameOf,
  notes,
  objects,
  ownClipboard,
  pictureFile,
  placeOn,
  saved,
  setSize,
  slideItems,
  tab,
  write,
} from "./slideEditor";

const search = (page: Page) => page.getByLabel("Search songs and the Bible");
const names = (page: Page) =>
  slideItems(page).evaluateAll((all) =>
    all.map((one) => one.querySelector(".drawn-page")?.textContent ?? ""),
  );

test("words are typed on the slide itself, with styles, bullets and levels", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Amazing love");
  await write(operator, "Click to add a title", "God so loved");
  await expect(objects(operator).first()).toHaveText("God so loved");
  await operator.keyboard.press("ControlOrMeta+m");
  await write(operator, "Click to add text", "His Son");
  await operator.keyboard.press("Enter");
  await operator.keyboard.press("Tab");
  await operator.keyboard.type("for us");
  const lines = objects(operator).nth(1).locator(".page-line");
  await expect(lines).toHaveText(["His Son", "for us"]);
  await expect(lines.nth(0)).toHaveAttribute("data-marker", "•");
  await expect(lines.nth(1)).toHaveAttribute("data-marker", "–");

  // One word in bold and one in another size, inside the same box.
  await operator.keyboard.press("Shift+ArrowLeft");
  await operator.keyboard.press("Shift+ArrowLeft");
  await operator.keyboard.press("ControlOrMeta+u");
  await expect(lines.nth(1).locator("span").last()).toHaveCSS("text-decoration-line", "underline");
  await expect(lines.nth(1).locator("span").last()).toHaveText("us");
  await expect(button(operator, "Underline")).toHaveAttribute("aria-pressed", "true");
  const size = operator.getByLabel("Font size", { exact: true });
  await size.fill("60");
  await size.press("Enter");
  await expect(lines.nth(1).locator("span").last()).toHaveCSS("font-size", "60px");
});

test("typing goes on where the caret is, and Backspace works over lines", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "");
  await write(operator, "Click to add a title", "Love never fails");
  for (let times = 0; times < 6; times += 1) await operator.keyboard.press("ArrowLeft");
  await operator.keyboard.press("Enter");
  const title = objects(operator).first().locator(".page-line");
  await expect(title).toHaveText(["Love never", " fails"]);
  await operator.keyboard.press("Backspace");
  await operator.keyboard.type(", ever");
  await expect(title).toHaveText(["Love never, ever fails"]);
  await operator.keyboard.press("Home");
  await operator.keyboard.press("Delete");
  await operator.keyboard.type("Real l");
  await expect(title).toHaveText(["Real love never, ever fails"]);
});

test("no letter is lost, however fast someone types", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Fast");
  const words = "The words keep coming very quickly here ".repeat(8).trim();
  await write(operator, "Click to add a title", words);
  await expect(objects(operator).first()).toHaveText(words);
});

test("a shape is drawn, moved, resized, turned and copied, and all of it can be undone", async ({
  launch,
}) => {
  const { operator } = await launch();
  await beginSlides(operator, "Shapes");
  await button(operator, "Shapes").click();
  await button(operator, "Ellipse").click();
  await drag(operator, [100, 330], [200, 430]);
  const shape = objects(operator).nth(2);
  expect(await frameOf(shape)).toEqual([100, 330, 100, 100]);
  // Alt switches the guides off.
  await drag(operator, [150, 405], [350, 465], "Alt");
  expect(await frameOf(shape)).toEqual([300, 390, 100, 100]);
  await drag(operator, [400, 490], [450, 510], "Shift");
  const [x, y, width, height] = await frameOf(shape);
  expect([x, y]).toEqual([300, 390]);
  expect(width).toBe(height);
  await operator.keyboard.press("ArrowLeft");
  expect((await frameOf(shape))[0]).toBe(294);
  await operator.keyboard.press("ControlOrMeta+d");
  await expect(objects(operator)).toHaveCount(4);
  await tab(operator, "Shape");
  const turn = operator.getByLabel("Rotation");
  await turn.fill("30");
  await turn.press("Enter");
  await expect(objects(operator).nth(3)).toHaveAttribute("style", /rotate\(30deg\)/);

  const undo = button(operator, "Undo");
  for (const count of [4, 3, 3, 3, 3]) {
    await undo.click();
    await expect(objects(operator)).toHaveCount(count);
  }
  expect(await frameOf(shape)).toEqual([100, 330, 100, 100]);
  await undo.click();
  await expect(objects(operator)).toHaveCount(2);
  await button(operator, "Redo").click();
  await expect(objects(operator)).toHaveCount(3);
});

test("several objects are marked with a box, grouped, and move together", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Group");
  for (const x of [100, 300]) {
    await button(operator, "Shapes").click();
    await button(operator, "Rectangle").click();
    await drag(operator, [x, 440], [x + 80, 500]);
  }
  await drag(operator, [20, 425], [420, 530]);
  await operator.keyboard.press("ControlOrMeta+g");
  await operator.keyboard.press("Escape");
  const at = await placeOn(operator);
  const place = at(140, 470);
  await operator.mouse.click(place.x, place.y);
  await operator.keyboard.press("ArrowRight");
  expect((await frameOf(objects(operator).nth(2)))[0]).toBe(106);
  expect((await frameOf(objects(operator).nth(3)))[0]).toBe(306);
  await operator.keyboard.press("Delete");
  await expect(objects(operator)).toHaveCount(2);
  await operator.keyboard.press("ControlOrMeta+z");
  await expect(objects(operator)).toHaveCount(4);
});

test("copy and paste work between slides, and plain words come in without anything else", async ({
  launch,
}) => {
  const { operator } = await launch();
  const clipboard = await ownClipboard(operator);
  await beginSlides(operator, "Paste");
  await write(operator, "Click to add a title", "Peace");
  await operator.keyboard.press("Escape");
  await clipboard.copy();
  await operator.keyboard.press("ControlOrMeta+m");
  await clipboard.paste();
  await expect(objects(operator).nth(2)).toHaveText("Peace");
  await operator.keyboard.press("Escape");

  await clipboard.hold({ "text/plain": "From a letter" });
  await chooseInMenu(operator, "Paste");
  await expect(objects(operator).nth(3)).toHaveText("From a letter");
  // This is how a web page or another program would hand over more than words.
  await clipboard.hold({
    "text/plain": "Only words",
    "text/html": '<b>Only words</b><img src="https://example.org/x.png">',
    "application/x-bth-slides": '{"objects":[{"kind":"box","html":"<img>"}]}',
  });
  await clipboard.paste();
  await expect(objects(operator).nth(4)).toHaveText("Only words");
  await expect(canvas(operator).locator("img, b:not(.canvas-step)")).toHaveCount(0);

  // A slide with everything on it is copied in the list.
  await slideItems(operator).nth(1).click();
  await clipboard.copy();
  await clipboard.paste();
  await expect(slideItems(operator)).toHaveCount(3);
  await expect(objects(operator)).toHaveCount(5);
});

test("the keys and the menu use the clipboard of the computer", async ({ launch }) => {
  test.skip(!process.env["CI"], "It would replace what the person at this computer has copied");
  const { electron, operator } = await launch();
  await beginSlides(operator, "Paste");
  await write(operator, "Click to add a title", "Peace");
  await operator.keyboard.press("Escape");
  await operator.keyboard.press("ControlOrMeta+c");
  await operator.keyboard.press("ControlOrMeta+m");
  await operator.keyboard.press("ControlOrMeta+v");
  await expect(objects(operator).nth(2)).toHaveText("Peace");
  await operator.keyboard.press("Escape");
  await electron.evaluate(({ clipboard }) => clipboard.writeText("From a letter"));
  await chooseInMenu(operator, "Paste");
  await expect(objects(operator).nth(3)).toHaveText("From a letter");
});

test("slides are moved, copied, hidden and deleted in the list", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Order");
  await write(operator, "Click to add a title", "A");
  for (const name of ["B", "C"]) {
    await operator.keyboard.press("ControlOrMeta+m");
    await write(operator, "Click to add a title", name);
  }
  await expect.poll(() => names(operator)).toEqual(["A", "B", "C"]);
  const [first, last] = await Promise.all(
    [0, 2].map(async (index) => (await slideItems(operator).nth(index).boundingBox())!),
  );
  await operator.mouse.move(last!.x + 60, last!.y + 30);
  await operator.mouse.down();
  await operator.mouse.move(first!.x + 60, first!.y + 20, { steps: 5 });
  await operator.mouse.up();
  await expect.poll(() => names(operator)).toEqual(["C", "A", "B"]);
  await operator.keyboard.press("ControlOrMeta+ArrowDown");
  await expect.poll(() => names(operator)).toEqual(["A", "C", "B"]);
  await slideItems(operator)
    .nth(2)
    .click({ modifiers: ["Shift"] });
  await operator.keyboard.press("ControlOrMeta+d");
  await expect.poll(() => names(operator)).toEqual(["A", "C", "B", "C", "B"]);
  await operator.keyboard.press("Delete");
  await expect.poll(() => names(operator)).toEqual(["A", "C", "B"]);
  await slideItems(operator).nth(0).click();
  await tab(operator, "Slide Show");
  await button(operator, "Hide Slide").click();
  await expect(slideItems(operator).nth(0)).toHaveAccessibleName("Slide 1, A, hidden");
  await operator.keyboard.press("ControlOrMeta+z");
  await expect(slideItems(operator).nth(0)).toHaveAccessibleName("Slide 1, A");
});

test("another design changes every slide, also the words that are there", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Design");
  await write(operator, "Click to add a title", "Welcome");
  await operator.keyboard.press("ControlOrMeta+m");
  await write(operator, "Click to add a title", "Today");
  await tab(operator, "Design");
  await button(operator, "Olive branch").click();
  const letters = slideItems(operator).locator(".page-line span");
  await expect(letters).toHaveText(["Welcome", "Today"]);
  const colors = await letters.evaluateAll((all) => all.map((one) => getComputedStyle(one).color));
  expect(colors[0]).not.toBe("rgb(255, 255, 255)");
  expect(colors[1]).toBe(colors[0]);
  await operator.keyboard.press("ControlOrMeta+z");
  await expect(button(operator, "Theme of the church")).toHaveAttribute("aria-pressed", "true");
});

test("a table grows with Tab, and its rows and columns can go", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Table");
  await tab(operator, "Insert");
  await button(operator, "Table").click();
  await button(operator, "2 × 2 table").click();
  for (const words of ["Day", "Time", "Sabbath", "9:00", "Sunday"]) {
    if (words !== "Day") await operator.keyboard.press("Tab");
    await operator.keyboard.type(words);
  }
  const cells = objects(operator).nth(2).locator(".page-cell");
  await expect(cells).toHaveCount(6);
  await expect(cells.nth(4)).toHaveText("Sunday");
  await tab(operator, "Table");
  await button(operator, "Delete Column").click();
  await expect(cells).toHaveText(["Time", "9:00", /^\W?$/]);
});

test("everything is still there after a power cut", async ({ launch, folder }) => {
  const first = await launch();
  await beginSlides(first.operator, "Camp");
  await write(first.operator, "Click to add a title", "Camp meeting");
  await notes(first.operator).fill("Speak slowly");
  const files = [
    await pictureFile(first.operator, join(folder, "one.png"), "red"),
    await pictureFile(first.operator, join(folder, "two.png"), "lime"),
  ];
  await first.operator.getByTestId("slide-files").setInputFiles(files);
  await expect(slideItems(first.operator)).toHaveCount(3);
  await saved(first.operator);
  await stop(first.electron);

  const { operator } = await launch();
  await search(operator).fill("camp");
  await operator.getByRole("option", { name: /Camp/ }).first().click();
  await button(operator, "Edit slides").click();
  await expect(slideItems(operator)).toHaveCount(3);
  await expect(notes(operator)).toHaveValue("Speak slowly");
  await expect(objects(operator).first()).toHaveText("Camp meeting");
  // Pictures of slides must not clutter the backgrounds.
  await button(operator, "Back").click();
  await button(operator, "Theme").click();
  await expect(button(operator, "one")).toHaveCount(0);
});

test("pictures from PowerPoint keep the order of its slides", async ({ launch, folder }) => {
  const { operator } = await launch();
  await beginSlides(operator, "From PowerPoint");
  // This is how PowerPoint names them, and how a computer lists them.
  const files = [
    await pictureFile(operator, join(folder, "Slide1.PNG"), "red", 100),
    await pictureFile(operator, join(folder, "Slide10.PNG"), "lime", 300),
    await pictureFile(operator, join(folder, "Slide2.PNG"), "blue", 200),
  ];
  await operator.getByTestId("slide-files").setInputFiles(files);
  // The empty slide that a new set starts with makes room for the pictures.
  await expect(slideItems(operator)).toHaveCount(3);
  const widths = () =>
    slideItems(operator)
      .locator("img")
      .evaluateAll((all) => all.map((one) => (one as HTMLImageElement).naturalWidth));
  await expect.poll(widths).toEqual([100, 200, 300]);
});

test("slides are part of a service, and have their own look", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Announcements");
  await write(operator, "Click to add a title", "Welcome home");
  await button(operator, "Back").click();
  const preview = operator.getByTestId("preview");
  await expect(preview).toContainText("Welcome home");
  await button(operator, "Theme").click();
  await button(operator, "Only these slides").click();
  await button(operator, "Plain black").click();
  const background = preview.locator(".backdrop").last();
  await expect(background).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await button(operator, "Find").click();
  await button(operator, "Add to service").click();
  const part = operator
    .getByRole("list", { name: "Order of service" })
    .getByRole("button", { name: /^Announcements/ });
  await expect(part).toBeVisible();
  await search(operator).fill("blessed assurance");
  await search(operator).press("Enter");
  await expect(preview).toContainText("Blessed assurance");
  await button(operator, "Service").click();
  await part.click();
  await expect(preview).toContainText("Welcome home");
  await expect(background).toHaveCSS("background-color", "rgb(0, 0, 0)");
});

test("a whole presentation is deleted and comes back", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Order");
  await saved(operator);
  await tab(operator, "File");
  await button(operator, "Delete all").click();
  await search(operator).fill("order");
  await expect(operator.getByRole("option", { name: /^Order/ })).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(operator.getByRole("option", { name: /^Order/ })).toHaveCount(1);
});

test("a slide can be made with the keyboard alone", async ({ launch }) => {
  const { operator } = await launch();
  await beginSlides(operator, "Keys");
  await operator.keyboard.press("F6");
  await operator.keyboard.press("F6");
  await operator.keyboard.press("F6");
  await expect(canvas(operator)).toBeFocused();
  await operator.keyboard.press("Tab");
  // The first letter counts. Nothing else has to be pressed before.
  await operator.keyboard.type("By keys");
  await expect(objects(operator).first()).toHaveText("By keys");
  await operator.keyboard.press("Escape");
  await operator.keyboard.press("Tab");
  await operator.keyboard.press("Enter");
  await operator.keyboard.type("b, c and l are letters");
  await expect(objects(operator).nth(1)).toHaveText("b, c and l are letters");
  await operator.keyboard.press("Escape");
  await operator.keyboard.press("Shift+ArrowUp");
  expect((await frameOf(objects(operator).nth(1)))[3]).toBeGreaterThan(96);
  // Tab leaves the slide after the last object, so nobody is caught in it.
  await operator.keyboard.press("Tab");
  await operator.keyboard.press("Tab");
  await expect(canvas(operator)).not.toBeFocused();
  await button(operator, "Shapes").focus();
  await operator.keyboard.press("Enter");
  await expect(button(operator, "Rectangle")).toBeFocused();
  await operator.keyboard.press("ArrowRight");
  await operator.keyboard.press("Enter");
  await expect(canvas(operator)).toBeFocused();
  await operator.keyboard.press("Enter");
  await expect(objects(operator)).toHaveCount(3);
});

test("what is chosen in the slide editor can be read in the light look too", async ({ launch }) => {
  const { operator } = await launch();
  await button(operator, "Light mode").click();
  await beginSlides(operator, "Light");
  for (const name of ["Home", "Design", "Transitions"]) {
    await tab(operator, name);
    expect(await accessibilityProblems(operator)).toEqual([]);
  }
  await tab(operator, "Home");
  for (const name of ["Background", "Font color", "Line spacing", "Arrange"]) {
    await button(operator, name).click();
    expect(await accessibilityProblems(operator)).toEqual([]);
    await operator.keyboard.press("Escape");
  }
});

test("the slide editor is accessible and fits a small window", async ({ launch }) => {
  const app = await launch();
  const { operator } = app;
  await beginSlides(operator, "Small");
  await write(operator, "Click to add a title", "A heading");
  await saved(operator);
  for (const name of ["File", "Home", "Insert", "Design", "Transitions", "Animations", "Shape"]) {
    await tab(operator, name);
    expect(await accessibilityProblems(operator)).toEqual([]);
  }
  await setSize(app, 800, 500);
  await tab(operator, "Home");
  for (const name of ["Back", "New slide", "Go Live with notes"]) {
    await expect(button(operator, name)).toBeInViewport({ ratio: 1 });
  }
  expect(await canvas(operator).evaluate((one) => one.clientHeight)).toBeGreaterThan(200);
  const across = await operator.evaluate(() => document.body.scrollWidth - innerWidth);
  expect(across).toBeLessThanOrEqual(0);
});
