import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import type { ElectronApplication, Locator, Page } from "@playwright/test";

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const canvas = (page: Page) => page.getByTestId("canvas");
/** The words of every object, from the back to the front. */
export const objects = (page: Page) => canvas(page).locator(".page-object");
export const slideItems = (page: Page) =>
  page.getByRole("listbox", { name: "Slides" }).getByRole("option");
export const notes = (page: Page) => page.getByRole("textbox", { name: "Notes" });
export const tab = (page: Page, name: string) =>
  page.getByRole("tab", { name, exact: true }).click();
/** What the church reads. While slides melt into each other, the old one is still there too. */
export const pageOf = (on: Page | Locator) =>
  on.locator('.layer[aria-hidden="false"]').getByTestId("page");
export const saved = (page: Page) =>
  expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible();

/** Opens the editor with an empty presentation. */
export async function beginSlides(page: Page, title: string): Promise<void> {
  const find = button(page, "Find");
  if (await find.isVisible()) await find.click();
  await button(page, "New slides").click();
  await page.getByRole("button", { name: /^Blank/ }).click();
  await page.getByLabel("Name", { exact: true }).fill(title);
}

export async function write(page: Page, prompt: string, words: string): Promise<void> {
  await canvas(page).getByText(prompt).click();
  await page.keyboard.type(words);
}

/** Between a place on the slide, in points, and a place in the window. */
export async function placeOn(page: Page) {
  const box = (await canvas(page).locator(".canvas-sheet").boundingBox())!;
  const scale = box.width / 960;
  return (x: number, y: number) => ({ x: box.x + x * scale, y: box.y + y * scale });
}

export async function drag(
  page: Page,
  from: [number, number],
  to: [number, number],
  key?: "Shift" | "Alt",
): Promise<void> {
  const at = await placeOn(page);
  const [start, end] = [at(...from), at(...to)];
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  if (key) await page.keyboard.down(key);
  await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2);
  await page.mouse.move(end.x, end.y);
  await page.mouse.up();
  if (key) await page.keyboard.up(key);
}

/** Where an object is, in points. */
export async function frameOf(object: Locator) {
  return object.evaluate((element) => {
    const { left, top, width, height } = (element as HTMLElement).style;
    return [left, top, width, height].map((length) => Math.round(parseFloat(length)));
  });
}

export async function pictureFile(
  page: Page,
  file: string,
  color: string,
  width = 320,
): Promise<string> {
  const drawn = { fill: color, width };
  const bytes = await page.evaluate(async ({ fill, width: size }) => {
    const sheet = new OffscreenCanvas(size, 180);
    const context = sheet.getContext("2d")!;
    context.fillStyle = fill;
    context.fillRect(0, 0, size, 180);
    return [...new Uint8Array(await (await sheet.convertToBlob()).arrayBuffer())];
  }, drawn);
  writeFileSync(file, Uint8Array.from(bytes));
  return file;
}

export const setSize = async (
  { electron }: { electron: ElectronApplication },
  width: number,
  height: number,
) =>
  electron.evaluate(
    ({ BrowserWindow }, size) =>
      BrowserWindow.getAllWindows()
        .toSorted((a, b) => a.id - b.id)[0]!
        .setContentSize(size.width, size.height),
    { width, height },
  );

/** From the menu of the right mouse button, which every window size has. */
export async function chooseInMenu(page: Page, name: string): Promise<void> {
  await canvas(page).click({ button: "right" });
  await page
    .locator(".context-menu")
    .getByRole("button", { name: new RegExp(`^${name}`) })
    .click();
}

/** Copies and pastes inside the page, so a test never replaces what the person has copied. */
export async function ownClipboard(page: Page) {
  await page.evaluate(() => {
    const held = { data: new DataTransfer() };
    Object.assign(window, { held });
    document.execCommand = (command) => {
      if (command !== "paste") held.data = new DataTransfer();
      const clipboardData = held.data;
      const event = new ClipboardEvent(command, { clipboardData, bubbles: true, cancelable: true });
      return !(document.activeElement ?? document.body).dispatchEvent(event);
    };
  });
  const run = (command: string) =>
    page.evaluate((name) => void document.execCommand(name), command);
  return {
    copy: () => run("copy"),
    paste: () => run("paste"),
    hold: (words: Record<string, string>) =>
      page.evaluate((all) => {
        const data = new DataTransfer();
        for (const [type, text] of Object.entries(all)) data.setData(type, text);
        (window as unknown as { held: { data: DataTransfer } }).held.data = data;
      }, words),
  };
}
