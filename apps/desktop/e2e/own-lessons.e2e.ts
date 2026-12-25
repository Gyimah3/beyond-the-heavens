import { readdirSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { ElectronApplication, Page } from "@playwright/test";
import { accessibilityProblems, openOutput, stop, test, words } from "./app";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const shown = (page: Page) => page.locator('.layer[aria-hidden="false"]');
const heading = (page: Page) => shown(page).getByTestId("slide-heading");
const pages = (page: Page) =>
  page.getByRole("list", { name: "Pages" }).getByRole("listitem").getByRole("button");
const lesson = (page: Page, title: string) => page.getByRole("article", { name: title });
const box = (page: Page, name: string) => page.getByLabel(name, { exact: true });
const saved = (page: Page) =>
  expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toBeVisible();

async function openChildren(page: Page): Promise<void> {
  const skip = button(page, "Skip");
  await skip.or(button(page, /^Children/)).waitFor();
  if (await skip.isVisible()) await skip.click();
  await button(page, /^Children/).click();
  await expect(button(page, "Make a lesson")).toBeVisible();
}

async function begin(page: Page, template: string | RegExp, title: string): Promise<void> {
  await openChildren(page);
  await button(page, "Make a lesson").click();
  await button(page, template).click();
  await box(page, "Name of the lesson").fill(title);
}

/** Chooses the page with this name from the strip. */
const openPage = (page: Page, name: string) =>
  pages(page).filter({ hasText: name }).first().click();

const resize = (electron: ElectronApplication, width: number, height: number) =>
  electron.evaluate(
    ({ BrowserWindow }, size) => {
      const [first] = BrowserWindow.getAllWindows().toSorted((a, b) => a.id - b.id);
      first!.setContentSize(size.width, size.height);
    },
    { width, height },
  );

/** A second of a real tone. */
function soundFile(file: string, seconds = 1): string {
  const rate = 8000;
  const samples = Buffer.alloc(rate * seconds * 2);
  for (let at = 0; at < samples.length / 2; at += 1) {
    samples.writeInt16LE(Math.round(Math.sin((at / rate) * 440 * 2 * Math.PI) * 3000), at * 2);
  }
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + samples.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(samples.length, 40);
  writeFileSync(file, Buffer.concat([head, samples]));
  return file;
}

/** A real video with sound, made by the browser inside the app. */
async function videoFile(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width: 320, height: 180 });
    const context = canvas.getContext("2d")!;
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    const sound = audio.createMediaStreamDestination();
    tone.connect(sound);
    tone.start();
    const stream = canvas.captureStream(20);
    stream.addTrack(sound.stream.getAudioTracks()[0]!);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const parts: Blob[] = [];
    recorder.ondataavailable = ({ data }) => parts.push(data);
    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    recorder.start(100);
    for (let step = 0; step < 60; step += 1) {
      context.fillStyle = step % 2 ? "#ffffff" : "#cc3300";
      context.fillRect(0, 0, 320, 180);
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
    }
    recorder.stop();
    await stopped;
    await audio.close();
    return [...new Uint8Array(await new Blob(parts).arrayBuffer())];
  });
  writeFileSync(file, Buffer.from(bytes));
  return file;
}

async function pictureFile(page: Page, file: string): Promise<string> {
  const bytes = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(640, 360);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#cc3300";
    context.fillRect(0, 0, 640, 360);
    return [...new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer())];
  });
  writeFileSync(file, Buffer.from(bytes));
  return file;
}

/** From the button of the page to a file of the computer. */
async function chooseFile(page: Page, file: string): Promise<void> {
  await button(page, /^(Choose a picture or video|Change)$/).click();
  await page.locator('dialog input[type="file"]').setInputFiles(file);
}

/** Every video and sound in a window, and whether someone can hear it. */
const players = (page: Page) =>
  page.locator("video, audio").evaluateAll((all) =>
    (all as HTMLMediaElement[]).map(({ paused, muted, currentTime }) => ({
      paused,
      muted,
      currentTime,
    })),
  );
const isPlaying = async (page: Page) => (await players(page)).some(({ paused }) => !paused);

test("a teacher makes a story, and the class sees only what was written", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Bible story/, "Ruth stays");
  await expect(pages(operator)).toHaveCount(11);
  await openPage(operator, "A question to start");
  await expect(operator.getByText("Nothing here yet")).toBeVisible();
  await expect(operator.getByText(/When were you afraid\?/)).toBeVisible();
  await box(operator, "Large words").fill("Who is your best friend?");
  await openPage(operator, "Story");
  await box(operator, "Words").fill("Naomi went home. Ruth went with her.");
  await box(operator, "Notes, only for you").fill("Bring a bag to pack");
  await saved(operator);

  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await expect(operator.getByRole("list", { name: "Steps" }).getByRole("listitem")).toHaveCount(3);
  await button(operator, "Show to the class").click();
  await expect(heading(output)).toHaveText("Ruth stays");
  await button(operator, "Next").click();
  await expect(heading(output)).toHaveText("Who is your best friend?");
  await button(operator, "Next").click();
  await expect(heading(output)).toHaveText("Naomi went home. Ruth went with her.");
  await expect(operator.getByText("Bring a bag to pack")).toBeVisible();
  await expect(button(operator, "Next")).toBeDisabled();
  for (const secret of ["Bring a bag", "Ask about their own life", "One picture and one"]) {
    await expect(output.getByText(secret)).toHaveCount(0);
  }
});

test("a lesson is saved by itself and is there after a power cut", async ({ launch }) => {
  const first = await launch("stay");
  await begin(first.operator, /^A topic from life/, "Honest at school");
  await openPage(first.operator, "What we can do");
  await box(first.operator, "Words").fill("- Say sorry");
  await saved(first.operator);
  await stop(first.electron);

  const { operator } = await launch("stay");
  await openChildren(operator);
  await expect(operator.getByRole("heading", { name: "Our lessons" })).toBeVisible();
  await expect(operator.getByRole("article").first()).toContainText("Honest at school");
  await lesson(operator, "Honest at school").getByRole("button", { name: "Change" }).click();
  await openPage(operator, "What we can do");
  await expect(box(operator, "Words")).toHaveValue("- Say sorry");
});

test("looking at a template leaves nothing behind", async ({ launch }) => {
  const { operator } = await launch("stay");
  await openChildren(operator);
  await button(operator, "Make a lesson").click();
  await button(operator, /^Memory verse/).click();
  await expect(box(operator, "Name of the lesson")).toBeVisible();
  await button(operator, "All lessons").click();
  await expect(button(operator, "Make a lesson")).toBeVisible();
  await expect(operator.getByRole("heading", { name: "Our lessons" })).toHaveCount(0);
});

test("pages are added, moved, copied and deleted, and deleting can be undone", async ({
  launch,
}) => {
  const { operator } = await launch("stay");
  await begin(operator, /^Only a quiz/, "Order");
  await button(operator, "Pages").click();
  for (const word of ["A", "B"]) {
    await button(operator, "Add a page").click();
    await button(operator, "Big words").click();
    await box(operator, "Large words").fill(word);
  }
  const order = () => pages(operator).getByTestId("slide-heading").allTextContents();
  await expect.poll(order).toEqual(["A", "B"]);
  await button(operator, "Move earlier").click();
  await expect.poll(order).toEqual(["B", "A"]);
  await button(operator, "Copy page").click();
  await expect.poll(order).toEqual(["B", "B", "A"]);
  await button(operator, "Move later").click();
  await box(operator, "Large words").fill("C");
  await expect.poll(order).toEqual(["B", "A", "C"]);
  await openPage(operator, "A");
  await button(operator, "Delete page").click();
  await expect.poll(order).toEqual(["B", "C"]);
  await button(operator, "Undo").click();
  await expect.poll(order).toEqual(["B", "A", "C"]);
});

test("own lessons are copied and deleted, and deleting can be undone", async ({ launch }) => {
  const { operator } = await launch("stay");
  await begin(operator, /^Bible story/, "David");
  await button(operator, "All lessons").click();
  await lesson(operator, "David").getByRole("button", { name: "Copy" }).click();
  await expect(box(operator, "Name of the lesson")).toHaveValue("David (copy)");
  await button(operator, "All lessons").click();
  await lesson(operator, "David (copy)").getByRole("button", { name: "Delete" }).click();
  await expect(lesson(operator, "David (copy)")).toHaveCount(0);
  await expect(lesson(operator, "David")).toBeVisible();
  await button(operator, "Undo").click();
  await expect(lesson(operator, "David (copy)")).toBeVisible();
});

test("a lesson of the app is only copied, and its pictures keep their maker's name", async ({
  launch,
}) => {
  const { operator } = await launch("stay");
  await openChildren(operator);
  const ready = lesson(operator, "Jesus walks on water");
  await expect(ready.getByRole("button", { name: "Change" })).toHaveCount(0);
  await expect(ready.getByRole("button", { name: "Delete" })).toHaveCount(0);
  await button(operator, "Make a lesson").click();
  await button(operator, "Start from Jesus walks on water").click();
  await expect(pages(operator)).toHaveCount(15);
  await expect(operator.getByText(/© Sweet Publishing, CC BY-SA 3.0/)).toBeVisible();
  await box(operator, "Name of the lesson").fill("Our storm");
  await openPage(operator, "Jesus told his friends");
  await box(operator, "Words").fill("Changed words");
  await saved(operator);
  await button(operator, "All lessons").click();
  await expect(lesson(operator, "Our storm")).toBeVisible();
  await ready.getByRole("button", { name: "Tell the story" }).click();
  await expect(operator.getByRole("list", { name: "Steps" })).toContainText(
    "Jesus told his friends",
  );
  await expect(operator.getByRole("list", { name: "Steps" })).not.toContainText("Changed words");
});

test("editing never changes what the class sees, until it is shown again", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^A topic from life/, "Sharing");
  await openPage(operator, "A question to start");
  await box(operator, "Large words").fill("Old words");
  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await button(operator, "Next").click();
  await button(operator, "Show to the class").click();
  await expect(heading(output)).toHaveText("Old words");

  await button(operator, "Back to editing").click();
  await box(operator, "Large words").fill("New words");
  // The arrow keys belong to the editor now.
  await pages(operator).nth(1).focus();
  await operator.keyboard.press("ArrowLeft");
  await expect(pages(operator).first()).toHaveAttribute("aria-pressed", "true");
  await saved(operator);
  await expect(heading(output)).toHaveText("Old words");

  await button(operator, "Tell the lesson").click();
  await expect(button(operator, "Show to the class")).toBeVisible();
  await button(operator, "Next").click();
  await expect(heading(output)).toHaveText("Old words");
  await button(operator, "Show to the class").click();
  await expect(heading(output)).toHaveText("New words");
});

test("each age can have its own words, and long words get a warning", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Bible story/, "Ages");
  await openPage(operator, "Story");
  const warning = operator.getByText(/too long to read from the back row/);
  await box(operator, "Words").fill("God is near.");
  await box(operator, "Different words for each age").check();
  await button(operator, "10 to 12").click();
  await expect(box(operator, "Words")).toHaveValue("God is near.");
  await expect(warning).toHaveCount(0);
  await box(operator, "Words").fill("God is near to all who call on him in truth. ".repeat(30));
  await expect(warning).toBeVisible();
  await button(operator, "4 to 6").click();
  await expect(box(operator, "Words")).toHaveValue("God is near.");
  await expect(warning).toHaveCount(0);
  await box(operator, "Words").fill("God is here!");

  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await button(operator, "Next").click();
  await button(operator, "Show to the class").click();
  await expect(heading(output)).toHaveText("God is here!");
});

test("a verse comes from the Bible, and its words disappear step by step", async ({ launch }) => {
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Memory verse/, "God so loved");
  await openPage(operator, "Learn the verse");
  await box(operator, "Find it in the Bible").fill("john 11 35");
  await button(operator, "Use John 11:35").click();
  await expect(box(operator, "Words of the verse")).toHaveValue("Jesus wept.");
  await expect(box(operator, "Where it is from")).toHaveValue("John 11:35 · KJV");
  // Two verses that belong together come together.
  await box(operator, "Find it in the Bible").fill("john 3 16-17");
  await button(operator, "Use John 3:16–17").click();
  await expect(box(operator, "Words of the verse")).toHaveValue(/For God so loved.*through him/s);
  // Enter may come before the Bible has answered.
  await box(operator, "Find it in the Bible").evaluate((input: HTMLInputElement) => {
    const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
    set!.call(input, "john 11 35");
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  await expect(box(operator, "Words of the verse")).toHaveValue("Jesus wept.");
  await button(operator, "First letters").click();
  await expect(words(operator.getByTestId("class-screen"))).toHaveText("J____ w___.");

  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await button(operator, "Next").click();
  await button(operator, "Show to the class").click();
  await expect(words(output)).toHaveText("Jesus wept.");
  await button(operator, "Next").click();
  await expect(words(output)).toHaveText("Jesus ____.");
  await button(operator, "Next").click();
  await expect(words(output)).toHaveText("J____ w___.");
});

test("a video plays only when asked, is heard once, and stops with the page or Black", async ({
  launch,
  folder,
}) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Bible story/, "Film");
  await openPage(operator, "Story");
  const file = await videoFile(operator, join(folder, "camp.webm"));
  await chooseFile(operator, file);
  await expect(operator.locator("dialog")).toHaveCount(0);
  await expect(operator.getByTestId("class-screen").locator("video")).toBeVisible();
  await saved(operator);
  // As when a USB stick is taken out.
  rmSync(file);

  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await button(operator, "Next").click();
  await expect(button(operator, "Play")).toBeDisabled();
  await button(operator, "Show to the class").click();
  await expect(output.locator("video")).toBeVisible();
  await expect(button(operator, "Play")).toBeEnabled();
  expect(await isPlaying(output)).toBe(false);

  await button(operator, "Play").click();
  await expect.poll(() => isPlaying(output)).toBe(true);
  await expect.poll(async () => (await players(output))[0]!.currentTime).toBeGreaterThan(0.2);
  expect((await players(output)).map(({ muted }) => muted)).toEqual([false]);
  expect((await players(operator)).every(({ muted }) => muted)).toBe(true);

  await button(operator, "Pause").click();
  await expect.poll(() => isPlaying(output)).toBe(false);
  expect((await players(output))[0]!.currentTime).toBeGreaterThan(0.1);
  await expect(button(operator, "Play")).toBeVisible();
  await operator.locator("body").press("p");
  await expect.poll(() => isPlaying(output)).toBe(true);

  await button(operator, "Black").click();
  await expect.poll(() => isPlaying(output)).toBe(false);
  await button(operator, "Black").click();
  await expect(output.locator("video")).toBeVisible();
  await operator.waitForTimeout(300);
  expect(await isPlaying(output)).toBe(false);

  for (const cover of ["Clear", "Logo"]) {
    await button(operator, "Play").click();
    await expect.poll(() => isPlaying(output)).toBe(true);
    await button(operator, cover).click();
    await expect.poll(() => isPlaying(output)).toBe(false);
    await button(operator, cover).click();
  }
  await button(operator, "Play").click();
  await expect.poll(() => isPlaying(output)).toBe(true);
  await button(operator, "Previous").click();
  // At once, not only after the old page has melted away.
  await expect.poll(() => isPlaying(output), { timeout: 400, intervals: [50] }).toBe(false);

  await button(operator, "Next").click();
  await button(operator, "Play").click();
  // It ends by itself, and is ready to play again.
  await expect(button(operator, "Pause")).toBeVisible();
  await expect(button(operator, "Play")).toBeVisible({ timeout: 12_000 });
  await button(operator, "Play").click();
  await expect.poll(() => isPlaying(output)).toBe(true);
  await button(operator, "Home").click();
  await expect.poll(() => isPlaying(output)).toBe(false);
});

test("a sound is played by the teacher and stops with the page", async ({ launch, folder }) => {
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Memory verse/, "Rain");
  await openPage(operator, "A question to start");
  await box(operator, "Large words").fill("What do you hear?");
  const file = soundFile(join(folder, "rain_drops.wav"), 20);
  await operator.locator('input[aria-label="Add a sound"]').setInputFiles(file);
  await expect(operator.getByText("rain drops")).toBeVisible();
  await saved(operator);
  rmSync(file);

  const output = await openOutput(app);
  await button(operator, "Tell the lesson").click();
  await button(operator, "Next").click();
  await button(operator, "Show to the class").click();
  await expect(heading(output)).toHaveText("What do you hear?");
  await expect(operator.getByText("0:00 of 0:20")).toBeVisible();
  expect(await isPlaying(output)).toBe(false);
  await button(operator, "Play").click();
  await expect.poll(() => isPlaying(output)).toBe(true);
  expect(await players(operator)).toEqual([]);
  await button(operator, "Stop").click();
  await expect.poll(() => isPlaying(output)).toBe(false);
  await button(operator, "Play").click();
  await expect.poll(() => isPlaying(output)).toBe(true);
  await button(operator, "Previous").click();
  await expect.poll(() => isPlaying(output)).toBe(false);
});

test("files that are too large, damaged or of another kind are explained", async ({
  launch,
  folder,
}) => {
  const { operator } = await launch("stay");
  await begin(operator, /^Bible story/, "Files");
  await openPage(operator, "Story");
  const make = (name: string, size?: number) => {
    const file = join(folder, name);
    writeFileSync(file, "this is not what its name says");
    if (size) truncateSync(file, size);
    return file;
  };
  const alert = operator.getByRole("alert");
  await button(operator, "Choose a picture or video").click();
  const input = operator.locator('dialog input[type="file"]');
  await input.setInputFiles(make("long.mp4", 300_000_001));
  await expect(alert).toContainText("“long.mp4” is too large. The most is 300 MB.");
  await input.setInputFiles(make("huge.jpg", 50_000_001));
  await expect(alert).toContainText("The most is 50 MB.");
  await input.setInputFiles(make("phone.mov"));
  await expect(alert).toContainText("cannot be shown here. Use a JPG, PNG or GIF");
  for (const name of ["broken.mp4", "broken.jpg", "broken.gif"]) {
    await input.setInputFiles(make(name));
    await expect(alert).toContainText(`“${name}” cannot be opened. It may be damaged.`);
  }
  await button(operator, "Close").click();
  await expect(alert).toHaveCount(0);

  const sound = operator.locator('input[aria-label="Add a sound"]');
  await sound.setInputFiles(make("broken.mp3"));
  await expect(alert).toContainText("“broken.mp3” cannot be opened.");
  await sound.setInputFiles(make("notes.pdf"));
  await expect(alert).toContainText("not a sound that can be played here");
  await sound.setInputFiles(make("long.wav", 50_000_001));
  await expect(alert).toContainText("The most is 50 MB.");
  await sound.setInputFiles(soundFile(join(folder, "good.wav")));
  await expect(operator.getByText("good", { exact: true })).toBeVisible();
  await expect(alert).toHaveCount(0);
  expect(readdirSync(join(folder, "pictures"))).toHaveLength(1);
});

test("a lost picture leaves the words, and tells only the teacher", async ({ launch, folder }) => {
  const first = await launch("stay");
  await begin(first.operator, /^Bible story/, "Lost");
  await openPage(first.operator, "Story");
  await box(first.operator, "Words").fill("Still here");
  await chooseFile(first.operator, await pictureFile(first.operator, join(folder, "a.png")));
  await expect(first.operator.getByTestId("class-screen").locator("img")).toBeVisible();
  await saved(first.operator);
  await stop(first.electron);
  for (const name of readdirSync(join(folder, "pictures"))) rmSync(join(folder, "pictures", name));

  const app = await launch("stay");
  const { operator } = app;
  await openChildren(operator);
  const output = await openOutput(app);
  await lesson(operator, "Lost").getByRole("button", { name: "Tell the lesson" }).click();
  await button(operator, "Next").click();
  await button(operator, "Show to the class").click();
  await expect(words(output)).toHaveText("Still here");
  await expect(output.locator("img.screen-image")).toHaveCount(0);
  await expect(operator.getByRole("alert")).toContainText("The file of this page is missing");
  await expect(output.getByText(/missing/)).toHaveCount(0);
});

test("pictures come from the Bible stories of the app, or are dropped on the page", async ({
  launch,
}) => {
  const { operator } = await launch("stay");
  await begin(operator, /^Bible story/, "Boat");
  await openPage(operator, "Story");
  await button(operator, "Choose a picture or video").click();
  await expect(operator.locator("dialog")).toContainText("© Sweet Publishing, CC BY-SA 3.0");
  await button(operator, "Jesus walks on water, picture 3").click();
  const picture = operator.getByTestId("class-screen").locator("img.screen-image");
  await expect(picture).toHaveAttribute("src", /lesson:water-3$/);
  await button(operator, "Remove").click();
  await expect(picture).toHaveCount(0);
  await button(operator, "Undo").click();
  await expect(picture).toBeVisible();
  await operator.evaluate(async () => {
    const canvas = new OffscreenCanvas(32, 18);
    canvas.getContext("2d")!.fillRect(0, 0, 32, 18);
    const data = new DataTransfer();
    data.items.add(new File([await canvas.convertToBlob()], "a.png", { type: "image/png" }));
    const place = document.querySelector(".class-stage")!;
    place.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true }));
  });
  await expect(picture).toHaveAttribute("src", /[0-9a-f]{64}\.webp$/);
  await expect(box(operator, "Name of the lesson")).toHaveValue("Boat");
});

test("a teacher builds every kind of question and plays them", async ({ launch }) => {
  test.slow();
  const app = await launch("stay");
  const { operator } = app;
  await begin(operator, /^Only a quiz/, "Ruth quiz");
  const screen = operator.getByTestId("class-screen");
  const add = async (kind: RegExp) => {
    const another = button(operator, "Add a question");
    if (await another.isVisible()) await another.click();
    await button(operator, kind).click();
  };
  await add(/^Choose an answer/);
  await expect(operator.getByText("Write the question.")).toBeVisible();
  await expect(button(operator, "Play the quiz")).toBeDisabled();
  await box(operator, "Question").fill("Who stayed with Naomi?");
  await box(operator, "Right answer").fill("Ruth");
  await expect(operator.getByText("Write the right answer and one wrong answer.")).toBeVisible();
  await box(operator, "Wrong answer 1").fill("Orpah");
  await expect(screen).toContainText("Who stayed with Naomi?");
  await expect(button(operator, "Play the quiz")).toBeEnabled();

  await add(/^True or false/);
  await box(operator, "Sentence").fill("Ruth was from Bethlehem.");
  await box(operator, "False").check();
  await box(operator, "Said after the answer").fill("She was from Moab.");
  await button(operator, "Answer").click();
  await expect(screen).toContainText("She was from Moab.");
  await button(operator, "Question").click();

  await add(/^Who am I/);
  await box(operator, "Clue 1").fill("I had a field.");
  await box(operator, "Right answer").fill("Boaz");
  await box(operator, "Wrong answer 1").fill("Obed");

  await add(/^Look closely/);
  await button(operator, "Choose a picture").click();
  await button(operator, "Jesus walks on water, picture 3").click();
  const zoomed = screen.locator(".quiz-picture img");
  const transform = () => zoomed.evaluate((image) => image.style.transform);
  await expect(zoomed).toBeVisible();
  const usual = await transform();
  await box(operator, "How much they see").focus();
  await operator.keyboard.press("ArrowLeft");
  await expect.poll(transform).not.toBe(usual);
  // On a small laptop the picture is partly scrolled away.
  await resize(app.electron, 1000, 640);
  await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(1000);
  await operator.locator(".spot-picture").scrollIntoViewIfNeeded();
  const picture = (await operator.locator(".spot-picture").boundingBox())!;
  const at = (x: number, y: number) =>
    [picture.x + picture.width * x, picture.y + picture.height * y] as const;
  await operator.mouse.move(...at(0.02, 0.02));
  await operator.mouse.down();
  await operator.mouse.move(...at(0.27, 0.27), { steps: 4 });
  await operator.mouse.up();
  await expect.poll(transform).toMatch(/^scale\((3\.9|4|4\.1)/);
  await box(operator, "Right answer").fill("A boat");
  await box(operator, "Wrong answer 1").fill("A house");

  await add(/^Right order/);
  await box(operator, "First").fill("Ruth walks to Bethlehem");
  await box(operator, "Then").fill("Ruth marries Boaz");
  await add(/^Choose an answer/);
  await expect(operator.getByText("Until then, it is left out of the quiz.")).toBeVisible();
  await saved(operator);

  const output = await openOutput(app);
  await button(operator, "Play the quiz").click();
  await expect(operator.getByText("5 questions for children of 7 to 9.")).toBeVisible();
  await button(operator, "Start the quiz").click();
  await button(operator, "First question").click();
  for (let number = 1; number <= 5; number += 1) {
    await expect(shown(output).getByText(`Question ${number} of 5`)).toBeVisible();
    await button(operator, "Start the clock").click();
    await button(operator, /Lions/).click();
    await operator
      .getByRole("group", { name: "Which answer?" })
      .locator('[data-right="true"]')
      .click();
    await button(operator, number < 5 ? "Next question" : "Show the winner").click();
  }
  await expect(output.getByTestId("winner")).toContainText("Lions");
});

test("a heading alone stands in the middle of the screen", async ({ launch }) => {
  const { operator } = await launch("stay");
  await openChildren(operator);
  await button(operator, "Make a lesson").click();
  await button(operator, /^A topic from life/).click();
  await box(operator, "Name of the lesson").fill("Phones");
  const screen = operator.getByTestId("class-screen");
  const frame = await screen.locator(".frame").boundingBox();
  // Only the letters: the box around them is as high as the screen.
  const middle = await screen.getByTestId("slide-heading").evaluate((title) => {
    const range = document.createRange();
    range.selectNodeContents(title);
    const letters = [...range.getClientRects()].toSorted((a, b) => a.height - b.height)[0]!;
    return letters.top + letters.height / 2;
  });
  const off = Math.abs(middle - (frame!.y + frame!.height / 2));
  expect(off).toBeLessThan(frame!.height * 0.06);
});

test("the church decides which pages a template offers", async ({ launch }) => {
  const { operator } = await launch("stay");
  await button(operator, "Skip").click();
  await button(operator, "Settings").click();
  await operator.locator("#church").selectOption("seventh-day-adventist");
  await button(operator, "Home").click();
  await button(operator, /^Children/).click();
  await button(operator, "Make a lesson").click();
  await button(operator, /^Bible story/).click();
  await expect(pages(operator)).toHaveCount(12);
  await openPage(operator, "Grace, character, mission");
  await expect(operator.getByText(/Mission: whom can I help/)).toBeVisible();
  await expect(button(operator, /Kindergarten/)).toBeVisible();
});

test("a lesson can be made with only the keyboard", async ({ launch }) => {
  const { operator } = await launch("stay");
  await openChildren(operator);
  await button(operator, "Make a lesson").focus();
  await operator.keyboard.press("Enter");
  await button(operator, /^A topic from life/).focus();
  await operator.keyboard.press("Enter");
  await expect(box(operator, "Name of the lesson")).toBeFocused();
  await operator.keyboard.type("Phones");
  await pages(operator).first().focus();
  await operator.keyboard.press("ArrowRight");
  await expect(pages(operator).nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(pages(operator).nth(1)).toBeFocused();
  // The app takes a second press that comes too soon for a worn key.
  await operator.waitForTimeout(150);
  await operator.keyboard.press("ArrowRight");
  await button(operator, "Choose a picture or video").focus();
  await operator.keyboard.press("Enter");
  await expect(operator.locator("dialog")).toBeVisible();
  await operator.keyboard.press("Escape");
  await expect(operator.locator("dialog")).toHaveCount(0);
  await expect(button(operator, "Choose a picture or video")).toBeFocused();
});

test("making a lesson can be used by everyone, also on a small laptop", async ({ launch }) => {
  test.slow();
  const { electron, operator } = await launch("stay");
  const isWhole = () =>
    operator.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  const check = async () => {
    for (const [width, height] of [
      [800, 500],
      [1200, 768],
    ] as const) {
      await resize(electron, width, height);
      await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(width);
      expect(await accessibilityProblems(operator)).toEqual([]);
      expect(await isWhole()).toBe(true);
    }
  };
  await openChildren(operator);
  await button(operator, "Make a lesson").click();
  await check();
  await button(operator, "Start from Jesus walks on water").click();
  await check();
  await resize(electron, 800, 500);
  await expect(button(operator, "Tell the lesson")).toBeInViewport({ ratio: 1 });
  await expect(operator.getByTestId("class-screen").locator(".frame")).toBeInViewport({ ratio: 1 });
  await expect(pages(operator).first()).toBeInViewport({ ratio: 1 });
  await expect(button(operator, "Delete page")).toBeInViewport({ ratio: 1 });
  await openPage(operator, "When I am afraid");
  await check();
  // A warning takes room, but never from the buttons.
  await box(operator, "Words of the verse").fill("They were afraid. ".repeat(80));
  await expect(operator.getByText(/too long to read/)).toBeVisible();
  await resize(electron, 800, 500);
  await expect.poll(() => operator.evaluate(() => innerWidth)).toBe(800);
  // Letters are a little taller on some computers.
  await operator.getByText(/too long to read/).evaluate((warning) => {
    warning.style.fontSize = "1.4rem";
  });
  const strip = await operator.getByRole("list", { name: "Pages" }).boundingBox();
  const tell = await button(operator, "Tell the lesson").boundingBox();
  expect(strip!.y + strip!.height).toBeLessThanOrEqual(tell!.y);
  await check();
  await button(operator, /^Quiz/).click();
  await check();
  await operator
    .getByRole("list", { name: "Questions" })
    .getByRole("button")
    .filter({ hasText: "Look closely" })
    .first()
    .click();
  await check();
  await button(operator, "All lessons").click();
  await check();
});

test("a template card shows the quiz just as the class sees it", async ({ launch }) => {
  const { operator: page } = await launch("stay");
  await openChildren(page);
  await button(page, "Make a lesson").click();
  const card = button(page, /^Only a quiz/);
  await expect(card.locator(".quiz-teams li")).toHaveCount(2);

  const outside = await card.locator(".quiz-options li, .quiz-teams li").evaluateAll((rows) =>
    rows.flatMap((row) => {
      const room = row.getBoundingClientRect();
      return [...row.children]
        .filter((part) => {
          const text = document.createRange();
          text.selectNodeContents(part);
          const drawn = text.getBoundingClientRect();
          const middle = (drawn.top + drawn.bottom) / 2;
          return Math.abs(middle - (room.top + room.bottom) / 2) > room.height / 5;
        })
        .map((part) => part.textContent);
    }),
  );

  expect(outside).toEqual([]);
});
