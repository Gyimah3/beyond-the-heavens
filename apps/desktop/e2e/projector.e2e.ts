import { expect } from "@playwright/test";
import type { ElectronApplication } from "@playwright/test";
import { openOutput, show, test } from "./app";
import { pretend } from "./screens";

const outputTitle = "Beyond Worship: Projector";

const outputBounds = (electron: ElectronApplication) =>
  electron.evaluate(
    ({ BrowserWindow }, title) =>
      BrowserWindow.getAllWindows()
        .find((w) => w.getTitle() === title && w.isVisible())
        ?.getBounds() ?? null,
    outputTitle,
  );

test("corrects a projector window that the system made the wrong size", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await electron.evaluate(({ BrowserWindow }) => {
    // Windows can apply the scaling of the wrong screen to the first calls.
    const real = BrowserWindow.prototype.setBounds;
    let wrong = 4;
    BrowserWindow.prototype.setBounds = function setBounds(bounds) {
      wrong -= 1;
      const width = wrong >= 0 ? 640 : bounds.width;
      real.call(this, { ...bounds, ...(width === undefined ? {} : { width }) });
    };
  });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(async () => (await outputBounds(electron))?.width).toBe(1280);
});

test("a flickering cable hides at once and opens one window when it settles", async ({
  launch,
}) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(() => outputBounds(electron)).not.toBeNull();
  await electron.evaluate(({ app }) => {
    const counter = globalThis as unknown as { opened: number };
    counter.opened = 0;
    app.on("browser-window-created", () => {
      counter.opened += 1;
    });
  });
  for (let i = 0; i < 5; i += 1) {
    await pretend(electron, { projector: null });
    expect(await outputBounds(electron)).toBeNull();
    await pretend(electron, { projector: 77 });
  }
  await expect.poll(() => outputBounds(electron)).not.toBeNull();
  const opened = await electron.evaluate(
    () => (globalThis as unknown as { opened: number }).opened,
  );
  expect(opened).toBe(1);
});

test("a clicker that repeats itself moves one slide", async ({ launch }) => {
  const { operator } = await launch();
  await show(operator, "one\n\ntwo\n\nthree\n\nfour");
  const live = operator.getByTestId("live");
  const click = () =>
    operator.evaluate(() => {
      for (let i = 0; i < 15; i += 1) {
        document.body.dispatchEvent(
          new KeyboardEvent("keydown", { key: "PageDown", bubbles: true, cancelable: true }),
        );
      }
    });
  await expect(live).toContainText("one");
  await click();
  await expect(live).toContainText("two");
  await operator.waitForTimeout(300);
  await expect(live).toContainText("two");
  await click();
  await expect(live).toContainText("three");
});

test("words that were hidden never flash up again", async ({ launch }) => {
  const app = await launch();
  const output = await openOutput(app);
  const press = (name: string) => app.operator.getByRole("button", { name, exact: true }).click();
  await show(app.operator, "old verse\n\nnew verse");
  await expect(output.getByTestId("slide-text")).toHaveText("old verse");
  await press("Black");
  await expect(output.getByTestId("slide-text")).toHaveCount(0);
  await output.evaluate(() => {
    const seen = globalThis as unknown as { seen: string[] };
    seen.seen = [];
    new MutationObserver(() => {
      seen.seen.push(document.body.innerText.trim());
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  await press("Logo");
  await press("Black");
  await app.operator.getByRole("button", { name: /^Slide 2/ }).click();
  await press("Go Live");
  await expect(output.getByTestId("slide-text")).toHaveText("new verse");
  const seen = await output.evaluate(() => (globalThis as unknown as { seen: string[] }).seen);
  expect(seen.length).toBeGreaterThan(0);
  expect(seen.join("|")).not.toContain("old verse");
});

test("looks at the screens again after the computer wakes", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(() => outputBounds(electron)).not.toBeNull();
  // Past the app's own second look, which follows every screen change.
  await operator.waitForTimeout(1500);
  await electron.evaluate(({ screen, powerMonitor }) => {
    const [own] = screen.getAllDisplays();
    // Only waking up may tell the app, not some other screen event.
    screen.removeAllListeners();
    screen.getAllDisplays = () => [own!];
    powerMonitor.emit("resume");
  });
  await expect(operator.getByRole("alert")).toContainText("not connected");
  expect(await outputBounds(electron)).toBeNull();
});

test("never covers the operator, whatever the screens do", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77 });
  await operator.getByLabel("Projector").selectOption("77");
  await expect.poll(() => outputBounds(electron)).not.toBeNull();
  const seed = Date.now() % 100_000;
  const result = await electron.evaluate(
    async ({ screen, BrowserWindow, powerMonitor }, { title, start }) => {
      let state = start;
      const random = (below: number) => {
        state = (state * 48_271 + 11) % 2_147_483_647;
        return state % below;
      };
      const realTimeout = globalThis.setTimeout;
      const pause = (ms: number) =>
        new Promise<void>((resolve) => {
          realTimeout(resolve, ms);
        });
      // Waiting times pass fifty times faster, so that many screens can come and go.
      globalThis.setTimeout = ((run: () => void, ms = 0) =>
        realTimeout(run, ms / 50)) as typeof setTimeout;
      const [own, epson] = screen.getAllDisplays() as [Electron.Display, Electron.Display];
      const operatorWindow = BrowserWindow.getAllWindows().find((w) => w.getTitle() !== title)!;
      let hasEpson = true;
      let onEpson = false;
      let shown = 0;
      const faults: string[] = [];
      screen.getAllDisplays = () => (hasEpson ? [own, epson] : [own]);
      screen.getDisplayMatching = () => (onEpson && hasEpson ? epson : own);
      for (let i = 0; i < 400; i += 1) {
        const action = random(5);
        if (action === 0) {
          hasEpson = !hasEpson;
          if (!hasEpson) onEpson = false;
          screen.emit(hasEpson ? "display-added" : "display-removed", {}, epson);
        } else if (action === 1) {
          onEpson = hasEpson && !onEpson;
          operatorWindow.emit("move");
        } else if (action === 2) {
          screen.emit("display-metrics-changed", {}, epson, ["bounds"]);
        } else if (action === 3) {
          powerMonitor.emit("resume");
        } else {
          await pause(random(60));
        }
        const outputs = BrowserWindow.getAllWindows().filter((w) => w !== operatorWindow);
        if (outputs.length > 1) faults.push(`${i}: ${outputs.length} projector windows`);
        if (outputs.length > 0 && (!hasEpson || onEpson)) faults.push(`${i}: covers the operator`);
        shown += outputs.length;
      }
      return { faults, shown };
    },
    { title: outputTitle, start: seed },
  );
  expect(result.faults, `seed ${seed}`).toEqual([]);
  expect(result.shown).toBeGreaterThan(10);
});
