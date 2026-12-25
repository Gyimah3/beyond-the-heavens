import { execFileSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AxeBuilder } from "@axe-core/playwright";
import { _electron, test as base } from "@playwright/test";
import type { ElectronApplication, Locator, Page } from "@playwright/test";

const appFolder = join(import.meta.dirname, "..");

export interface RunningApp {
  electron: ElectronApplication;
  operator: Page;
}

interface Fixtures {
  folder: string;
  /** Opens the app and goes to the worship screen, unless told to stay where it opens. */
  launch: (stay?: "stay") => Promise<RunningApp>;
}

/** From wherever the app opens to the worship screen. */
export async function enterWorship(operator: Page): Promise<void> {
  const skip = operator.getByRole("button", { name: "Skip", exact: true });
  const start = operator.getByRole("button", { name: "Start", exact: true });
  const search = operator.getByLabel("Search songs");
  await skip.or(start).or(search).waitFor();
  if (await skip.isVisible()) {
    await skip.click();
    await start.waitFor();
  }
  if (await start.isVisible()) await start.click();
  await search.waitFor();
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the braces
  folder: async ({}, provide) => {
    const folder = mkdtempSync(join(tmpdir(), "bth-e2e-"));
    await provide(folder);
    rmSync(folder, { recursive: true, force: true, maxRetries: 10 });
  },
  launch: async ({ folder }, provide) => {
    const running: ChildProcess[] = [];
    await provide(async (stay) => {
      const electron = await _electron.launch({
        args: [appFolder],
        env: { ...process.env, BTH_USER_DATA: folder } as Record<string, string>,
      });
      running.push(electron.process());
      const operator = await electron.firstWindow();
      if (!stay) await enterWorship(operator);
      return { electron, operator };
    });
    await Promise.all(running.map((child) => kill(child)));
  },
});

/** Ends the app without its quit question, as a power cut would. */
export async function stop(electron: ElectronApplication): Promise<void> {
  await kill(electron.process());
}

async function kill(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((resolve) => {
    child.once("exit", resolve);
  });
  if (process.platform === "win32") {
    // Windows leaves helper processes behind, and they keep files locked.
    try {
      execFileSync("taskkill", ["/pid", `${child.pid}`, "/T", "/F"], { stdio: "ignore" });
    } catch {
      // It also fails when a helper ends by itself first. Waiting below shows if the app is gone.
    }
  } else {
    child.kill("SIGKILL");
  }
  await exited;
}

export async function openOutput({ electron, operator }: RunningApp): Promise<Page> {
  const opening = electron.waitForEvent("window");
  await operator.getByLabel("Projector").selectOption("window");
  const output = await opening;
  await output.waitForLoadState();
  return output;
}

export async function quickText(operator: Page): Promise<Locator> {
  const box = operator.getByLabel("Text to show");
  if (!(await box.isVisible())) await operator.getByRole("button", { name: "Quick text" }).click();
  return box;
}

export async function show(operator: Page, text: string): Promise<void> {
  await (await quickText(operator)).fill(text);
  await operator.getByRole("button", { name: "Go Live" }).click();
}

/** Reads a window through the main process, because Playwright loses a page that crashed. */
export function textInWindow(
  electron: ElectronApplication,
  title: string,
  selector = "body",
): Promise<string> {
  return electron.evaluate(
    async ({ BrowserWindow }, target) => {
      const window = BrowserWindow.getAllWindows().find((w) => w.getTitle() === target.title);
      if (!window || window.webContents.isCrashed() || window.webContents.isLoading()) return "";
      const script = `document.querySelector(${JSON.stringify(target.selector)})?.innerText ?? ""`;
      // A page that is closing may refuse the question, or never answer it.
      return Promise.race([
        window.webContents.executeJavaScript(script).then(String, () => ""),
        new Promise<string>((resolve) => {
          setTimeout(resolve, 1000, "");
        }),
      ]);
    },
    { title, selector },
  );
}

/** Returns once the page is really gone. */
export function crash(electron: ElectronApplication, title: string): Promise<void> {
  return electron.evaluate(async ({ BrowserWindow }, target) => {
    const window = BrowserWindow.getAllWindows().find((w) => w.getTitle() === target);
    if (!window) throw new Error(`No window called ${target}`);
    const gone = new Promise<void>((resolve) => {
      window.webContents.once("render-process-gone", () => resolve());
    });
    window.webContents.forcefullyCrashRenderer();
    await gone;
  }, title);
}

/** The words on a screen. While slides melt into each other, the old ones are still there too. */
export function words(on: Page | Locator): Locator {
  return on.locator('.layer[aria-hidden="false"]').getByTestId("slide-text");
}

export async function accessibilityProblems(page: Page) {
  // Buttons fade between looks. Halfway through, their contrast is not what people get.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        // Bubbles float for ever.
        .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
        .map(({ finished }) => finished.catch(() => {})),
    ),
  );
  // Legacy mode, because Electron cannot open the extra page Axe normally uses.
  const { violations } = await new AxeBuilder({ page }).setLegacyMode().analyze();
  return violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(" ")}`);
}
