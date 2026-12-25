import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { expect } from "@playwright/test";
import type { ElectronApplication } from "@playwright/test";
import { openOutput, show, stop, test } from "./app";

const outputTitle = "Beyond Worship: Projector";

interface Pretend {
  projector: number | null;
  operatorOnProjector?: boolean;
}

/** Pretends that a projector called Epson is plugged in, because test computers have one screen. */
function pretend(electron: ElectronApplication, setup: Pretend): Promise<void> {
  return electron.evaluate(({ screen, BrowserWindow }, { projector, operatorOnProjector }) => {
    const memory = globalThis as unknown as { realScreens?: () => Electron.Display[] };
    memory.realScreens ??= screen.getAllDisplays.bind(screen);
    const own = memory.realScreens()[0]!;
    const size = { width: 1280, height: 720 };
    const area = { x: own.bounds.x + own.bounds.width, y: own.bounds.y, ...size };
    const epson = { ...own, id: projector ?? 0, label: "Epson", size, bounds: area };
    const before = screen.getAllDisplays().length;
    const displays = projector === null ? [own] : [own, epson];
    screen.getAllDisplays = () => displays;
    screen.getDisplayMatching = () => (operatorOnProjector ? epson : own);
    if (displays.length > before) screen.emit("display-added", {}, epson);
    else if (displays.length < before) screen.emit("display-removed", {}, epson);
    else
      BrowserWindow.getAllWindows()
        .find((w) => w.getTitle() === "Beyond Worship")
        ?.emit("move");
  }, setup);
}

const projectorIsVisible = (electron: ElectronApplication) =>
  electron.evaluate(
    ({ BrowserWindow }, title) =>
      BrowserWindow.getAllWindows().some((w) => w.getTitle() === title && w.isVisible()),
    outputTitle,
  );

test("keys on the projector list move slides, never the projector", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  const picker = operator.getByLabel("Projector");
  await picker.selectOption("77");
  await expect(picker).not.toBeFocused();
  await show(operator, "one\n\ntwo");
  const live = operator.getByTestId("live");
  for (const [key, text] of [
    ["ArrowRight", "two"],
    ["ArrowUp", "one"],
    ["PageDown", "two"],
  ] as const) {
    await picker.focus();
    await operator.keyboard.press(key);
    await expect(live).toContainText(text);
    await expect(picker).toHaveValue("77");
  }
  await picker.focus();
  await operator.keyboard.press("w");
  await expect(picker).toHaveValue("77");
});

test("hiding the app does not uncover the desktop on the projector", async ({ launch }) => {
  test.skip(process.platform !== "darwin", "Only macOS can hide an app");
  const app = await launch();
  await openOutput(app);
  await expect.poll(() => projectorIsVisible(app.electron)).toBe(true);
  const hideItems = await app.electron.evaluate(
    ({ Menu }) =>
      Menu.getApplicationMenu()!.items.flatMap((item) =>
        (item.submenu?.items ?? []).filter(({ role }) => role === ("hide" as string)),
      ).length,
  );
  expect(hideItems).toBe(0);
  await app.electron.evaluate(async ({ app: main, BrowserWindow }, title) => {
    const window = BrowserWindow.getAllWindows().find((w) => w.getTitle() === title)!;
    const hidden = new Promise<void>((resolve) => {
      window.once("hide", () => resolve());
    });
    main.hide();
    await hidden;
  }, outputTitle);
  await expect.poll(() => projectorIsVisible(app.electron)).toBe(true);
});

test("the projector is remembered after a normal quit", async ({ launch, folder }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(() => projectorIsVisible(electron)).toBe(true);
  const closed = electron.waitForEvent("close");
  await electron.evaluate(({ app: main, dialog }) => {
    dialog.showMessageBox = () => Promise.resolve({ response: 1, checkboxChecked: false });
    setTimeout(() => main.quit(), 50);
  });
  await closed;
  const db = new DatabaseSync(join(folder, "library.db"));
  const row = db.prepare("SELECT value FROM settings WHERE key = 'projector'").get();
  db.close();
  expect(JSON.parse(String(row?.["value"]))).toMatchObject({ type: "display", label: "Epson" });
});

test("the projector never covers the operator, and says why it is hidden", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(() => projectorIsVisible(electron)).toBe(true);

  await pretend(electron, { projector: 77, operatorOnProjector: true });
  await expect(operator.getByRole("alert")).toContainText("This window is on the projector");
  expect(await projectorIsVisible(electron)).toBe(false);

  await pretend(electron, { projector: 77 });
  await expect(operator.getByRole("alert")).toHaveCount(0);
  await expect.poll(() => projectorIsVisible(electron)).toBe(true);
});

test("a replugged projector comes back with its slide, under a new number", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  const picker = operator.getByLabel("Projector");
  await picker.selectOption("77");
  await show(operator, "Amazing grace");
  await pretend(electron, { projector: null });
  await expect(operator.getByRole("alert")).toContainText("not connected");
  expect(await projectorIsVisible(electron)).toBe(false);

  const opening = electron.waitForEvent("window");
  await pretend(electron, { projector: 88 });
  const output = await opening;
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
  await expect(picker).toHaveValue("88");
  await picker.selectOption("off");
  await expect.poll(() => projectorIsVisible(electron)).toBe(false);
});

test("a full disk does not stop projection, and the operator is told", async ({
  launch,
  folder,
}) => {
  const first = await launch();
  await stop(first.electron);
  const db = new DatabaseSync(join(folder, "library.db"));
  db.exec(`CREATE TRIGGER full BEFORE INSERT ON settings
           BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END`);
  db.close();

  const app = await launch();
  await expect(app.operator.getByRole("alert")).toContainText("not being saved");
  await pretend(app.electron, { projector: 77 });
  await expect(app.operator.getByLabel("Projector")).toContainText("Epson");
  const output = await openOutput(app);
  await show(app.operator, "Amazing grace");
  await expect(output.getByTestId("slide-text")).toHaveText("Amazing grace");
  await expect(app.operator.getByRole("alert")).toHaveCount(1);
});

test("Enter sends the slide that was just clicked", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  await show(app.operator, "one\n\ntwo");
  await app.operator.getByRole("button", { name: "Slide 2" }).click();
  await app.operator.keyboard.press("Enter");
  await expect(output.getByTestId("slide-text")).toHaveText("two");
});

test("holding Enter on Black does not flash the screen", async ({ launch }) => {
  const { operator } = await launch();
  await show(operator, "one");
  const black = operator.getByRole("button", { name: "Black", exact: true });
  await black.focus();
  // Pressing down again without letting go is what a held key does.
  for (let i = 0; i < 4; i += 1) await operator.keyboard.down("Enter");
  await operator.keyboard.up("Enter");
  await expect(black).toHaveAttribute("aria-pressed", "true");
});

test("spelling never downloads dictionaries", async ({ launch }) => {
  const { electron } = await launch();
  const enabled = await electron.evaluate(({ session }) =>
    session.defaultSession.isSpellCheckerEnabled(),
  );
  expect(enabled).toBe(false);
});
