import type { ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron, test as base } from "@playwright/test";
import type { ElectronApplication, Page } from "@playwright/test";

const appFolder = join(import.meta.dirname, "..");

export interface RunningApp {
  electron: ElectronApplication;
  operator: Page;
}

interface Fixtures {
  folder: string;
  launch: () => Promise<RunningApp>;
}

export const test = base.extend<Fixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the braces
  folder: async ({}, provide) => {
    const folder = mkdtempSync(join(tmpdir(), "bth-e2e-"));
    await provide(folder);
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  },
  launch: async ({ folder }, provide) => {
    const running: ChildProcess[] = [];
    await provide(async () => {
      const electron = await _electron.launch({
        args: [appFolder],
        env: { ...process.env, BTH_USER_DATA: folder } as Record<string, string>,
      });
      running.push(electron.process());
      const operator = await electron.firstWindow();
      await operator.getByLabel("Text to show").waitFor();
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
  child.kill("SIGKILL");
  await exited;
}

export async function openOutput({ electron, operator }: RunningApp): Promise<Page> {
  const opening = electron.waitForEvent("window");
  await operator.getByLabel("Projector").selectOption("window");
  const output = await opening;
  await output.waitForLoadState();
  return output;
}

export async function show(operator: Page, text: string): Promise<void> {
  await operator.getByLabel("Text to show").fill(text);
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
      return String(await window.webContents.executeJavaScript(script));
    },
    { title, selector },
  );
}

export function crash(electron: ElectronApplication, title: string): Promise<void> {
  return electron.evaluate(({ BrowserWindow }, target) => {
    BrowserWindow.getAllWindows()
      .find((w) => w.getTitle() === target)
      ?.webContents.forcefullyCrashRenderer();
  }, title);
}
