import { readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openOutput, show, stop, test, words } from "./app";

const looks = (operator: Page) => operator.getByRole("button", { name: "Theme", exact: true });
const look = (operator: Page, name: string) => operator.getByRole("button", { name, exact: true });
const goLive = (operator: Page) => operator.getByRole("button", { name: "Go Live" }).click();
const pictureInput = 'input[aria-label="Add your own"]';

/** Makes a real picture or video with the browser inside the app. */
async function makeFile(page: Page, file: string, type: "image/png" | "video/webm") {
  const bytes = await page.evaluate(async (kind) => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 180;
    const context = canvas.getContext("2d")!;
    const paint = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 320, 180);
    };
    paint("#ffffff");
    let blob: Blob;
    if (kind === "image/png") {
      blob = await new Promise((resolve) => {
        canvas.toBlob((made) => resolve(made!));
      });
    } else {
      const recorder = new MediaRecorder(canvas.captureStream(20), { mimeType: kind });
      const parts: Blob[] = [];
      recorder.ondataavailable = ({ data }) => parts.push(data);
      const stopped = new Promise((resolve) => {
        recorder.onstop = resolve;
      });
      recorder.start(100);
      // A slow computer needs longer before the first pictures are in the file.
      const size = () => parts.reduce((sum, part) => sum + part.size, 0);
      for (let step = 0; step < 20 || (size() < 1000 && step < 200); step += 1) {
        paint(step % 2 ? "#ffffff" : "#ff0000");
        await new Promise((resolve) => {
          setTimeout(resolve, 50);
        });
      }
      recorder.stop();
      await stopped;
      blob = new Blob(parts);
    }
    return [...new Uint8Array(await blob.arrayBuffer())];
  }, type);
  writeFileSync(file, Buffer.from(bytes));
}

const shot = async (page: Page) =>
  (await page.getByTestId("slide").screenshot()).toString("base64");

test("a moving background reaches the church only with Go Live, and keeps moving", async ({
  launch,
}) => {
  const app = await launch();
  const output = await openOutput(app);
  const { operator } = app;
  await show(operator, "Shall we gather");
  await looks(operator).click();
  await look(operator, "River").click();
  await expect(operator.getByTestId("preview").locator(".backdrop img")).toBeVisible();
  await expect(output.locator(".backdrop img")).toHaveCount(0);

  await goLive(operator);
  await expect(output.locator(".backdrop img")).toBeVisible();
  await expect(words(output)).toHaveCount(1);
  const canMove = await output.evaluate(() => {
    const options = { failIfMajorPerformanceCaveat: true };
    return document.createElement("canvas").getContext("webgl2", options) !== null;
  });
  // Without a graphics card the still picture stays.
  await expect(output.locator("canvas")).toBeVisible({ visible: canMove });
  if (!canMove) return;
  const before = await shot(output);
  await expect.poll(() => shot(output)).not.toBe(before);
});

test("an own picture becomes a look, without the file it came from", async ({ launch, folder }) => {
  const app = await launch();
  const { operator } = app;
  const file = join(folder, "youth_camp.png");
  await makeFile(operator, file, "image/png");
  await looks(operator).click();
  await operator.locator(pictureInput).setInputFiles(file);
  await expect(look(operator, "youth camp")).toHaveAttribute("aria-pressed", "true");
  // The picture is white and so are the words, so the app covers it by itself.
  const veil = operator.getByTestId("preview").locator(".veil");
  expect(Number(await veil.evaluate((e) => e.style.opacity))).toBeGreaterThan(0.4);

  rmSync(file);
  await stop(app.electron);
  const again = await launch();
  const output = await openOutput(again);
  await show(again.operator, "Hello");
  const picture = output.locator(".backdrop img");
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(320);
});

test("an own video plays behind the words", async ({ launch, folder }) => {
  const app = await launch();
  const { operator } = app;
  const file = join(folder, "river.webm");
  await makeFile(operator, file, "video/webm");
  await looks(operator).click();
  await operator.locator(pictureInput).setInputFiles(file);
  await expect(look(operator, "river")).toHaveAttribute("aria-pressed", "true");
  const output = await openOutput(app);
  await show(operator, "Hello");
  const video = output.locator("video");
  await expect(video).toBeVisible();
  const moment = () => video.evaluate((e: HTMLVideoElement) => e.currentTime);
  const before = await moment();
  await expect.poll(moment).not.toBe(before);
});

test("dropping a picture on the window adds it", async ({ launch }) => {
  const { operator } = await launch();
  await operator.evaluate(async () => {
    const canvas = new OffscreenCanvas(32, 18);
    canvas.getContext("2d")!.fillRect(0, 0, 32, 18);
    const data = new DataTransfer();
    data.items.add(new File([await canvas.convertToBlob()], "Easter.png", { type: "image/png" }));
    document.body.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true }));
  });
  await expect(look(operator, "Easter")).toHaveAttribute("aria-pressed", "true");
});

test("a file that cannot be shown is refused with advice", async ({ launch, folder }) => {
  const { operator } = await launch();
  await looks(operator).click();
  for (const name of ["broken.mp4", "broken.jpg"]) {
    writeFileSync(join(folder, name), "not a picture");
    await operator.locator(pictureInput).setInputFiles(join(folder, name));
    await expect(operator.getByRole("alert")).toContainText("cannot be shown here");
    await expect(look(operator, "broken")).toHaveCount(0);
    await look(operator, "Sea").click();
    await expect(operator.getByRole("alert")).toHaveCount(0);
  }
});

test("a lost picture leaves its color for the church and a message for the operator", async ({
  launch,
  folder,
}) => {
  const app = await launch();
  const { operator } = app;
  await makeFile(operator, join(folder, "a.png"), "image/png");
  await looks(operator).click();
  await operator.locator(pictureInput).setInputFiles(join(folder, "a.png"));
  await expect(look(operator, "a")).toBeVisible();
  await stop(app.electron);
  const pictures = join(folder, "pictures");
  for (const name of readdirSync(pictures)) rmSync(join(pictures, name));

  const again = await launch();
  const output = await openOutput(again);
  await show(again.operator, "Still here");
  await expect(words(output)).toHaveText("Still here");
  await expect(output.locator(".backdrop img")).toBeHidden();
  await expect(again.operator.getByRole("alert")).toContainText("picture of this theme is missing");
});

test("customizing shows in Preview, can be undone and goes back to original", async ({
  launch,
}) => {
  const { operator } = await launch();
  await looks(operator).click();
  const box = operator.getByTestId("preview").locator(".screen-words");
  const transform = () => box.evaluate((e) => getComputedStyle(e).textTransform);
  await operator.getByRole("button", { name: "Customize" }).click();
  await operator.getByLabel("Capitals").check();
  await expect.poll(transform).toBe("uppercase");
  await operator.getByRole("button", { name: "Cancel" }).click();
  await expect.poll(transform).toBe("none");

  await operator.getByRole("button", { name: "Customize" }).click();
  await operator.getByLabel("Capitals").check();
  await operator.getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(transform).toBe("uppercase");
  await operator.getByRole("button", { name: "Undo" }).click();
  await expect.poll(transform).toBe("none");

  await operator.getByRole("button", { name: "Customize" }).click();
  await operator.getByLabel("Capitals").check();
  await operator.getByRole("button", { name: "Save", exact: true }).click();
  await operator.getByRole("button", { name: "Customize" }).click();
  await operator.getByRole("button", { name: "Back to original" }).click();
  await expect.poll(transform).toBe("none");
});

test("smaller words get smaller, also in a long verse", async ({ launch }) => {
  const { operator } = await launch();
  await show(operator, "A long line of words that fills the screen\n".repeat(7));
  await looks(operator).click();
  await operator.getByRole("button", { name: "Customize" }).click();
  const text = words(operator.getByTestId("preview"));
  const size = () => text.evaluate((e) => parseFloat(e.style.fontSize));
  const usual = await size();
  await operator.getByLabel("Size").fill("50");
  await expect.poll(size).toBeCloseTo(usual / 2, 0);
});

test("the fonts of this computer can be chosen", async ({ launch }) => {
  test.slow();
  const { operator } = await launch();
  const problems: string[] = [];
  // Chromium also writes a warning each time a moving background gives back the graphics card.
  operator.on("console", (message) => {
    if (message.type() === "error") problems.push(message.text());
  });
  await looks(operator).click();
  await operator.getByRole("button", { name: "Customize" }).click();
  // A new computer can take a while to list them for the first time.
  await expect
    .poll(() => operator.locator("#look-font optgroup option").count(), {
      timeout: 60_000,
      message: `Fonts are listed. ${problems.join(" ")}`,
    })
    .toBeGreaterThan(3);
  expect(problems).toEqual([]);
});

test("one song has its own look", async ({ launch }) => {
  const { operator } = await launch();
  const picture = operator.getByTestId("preview").locator(".backdrop img");
  const open = async (title: string) => {
    await operator.getByLabel("Search songs").fill(title);
    await operator.getByRole("option", { name: title }).first().click();
    await expect(operator.getByRole("heading", { name: title })).toBeVisible();
  };
  await open("Amazing Grace");
  await looks(operator).click();
  await operator.getByRole("button", { name: "This song" }).click();
  await look(operator, "Aurora").click();
  await expect(picture).toBeVisible();
  await open("Holy, Holy, Holy");
  await expect(picture).toHaveCount(0);
  await open("Amazing Grace");
  await expect(picture).toBeVisible();
  await looks(operator).click();
  await operator.getByRole("button", { name: "Same as the church" }).click();
  await expect(picture).toHaveCount(0);
});

test("the Logo button shows the church's own logo", async ({ launch, folder }) => {
  const app = await launch();
  const { operator } = app;
  const output = await openOutput(app);
  await makeFile(operator, join(folder, "logo.png"), "image/png");
  await operator.getByRole("button", { name: "Settings" }).click();
  await operator
    .locator('input[aria-label="Choose your logo"]')
    .setInputFiles(join(folder, "logo.png"));
  await expect(operator.getByRole("button", { name: "Use the dove" })).toBeVisible();
  await show(operator, "Hello");
  await operator.getByRole("button", { name: "Logo", exact: true }).click();
  const logo = output.locator(".screen-logo img[data-own]");
  await expect(logo).toBeVisible();
  expect(await logo.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(320);
  await looks(operator).click();
  await expect(look(operator, "logo")).toHaveCount(0);
});

test("the looks do not cover each other, also in the smallest window", async ({ launch }) => {
  const { electron, operator } = await launch();
  await looks(operator).click();
  for (const [width, height] of [
    [1200, 800],
    [800, 500],
  ] as const) {
    await electron.evaluate(
      ({ BrowserWindow }, size) =>
        BrowserWindow.getAllWindows()[0]!.setSize(size.width, size.height),
      { width, height },
    );
    const box = async (name: string) => (await look(operator, name).boundingBox())!;
    await expect
      .poll(async () => {
        const [first, below, customize, tab] = [
          await box("Sapphire"),
          await box("Light"),
          await box("Customize"),
          await box("Find"),
        ];
        return (
          first.height > first.width / 2 &&
          below.y >= first.y + first.height &&
          customize.y > first.y + first.height &&
          first.y >= tab.y + tab.height
        );
      })
      .toBe(true);
  }
});
