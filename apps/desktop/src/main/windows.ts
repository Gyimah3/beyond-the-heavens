import { join } from "node:path";
import { app, BrowserWindow, session } from "electron";
import type { Rectangle } from "electron";
import { en } from "@bth/ui/en";

const developmentServer = app.isPackaged ? undefined : process.env["ELECTRON_RENDERER_URL"];

/** Installed apps carry their own icon. Without this, one started from the code shows Electron's. */
const icon = app.isPackaged ? undefined : join(import.meta.dirname, "../../build/icon.png");

export function showIconInDock(): void {
  if (icon) app.dock?.setIcon(icon);
}

type Page = "operator" | "output";

const webPreferences = (page: Page) => ({
  preload: join(import.meta.dirname, `../preload/${page}.cjs`),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  // The projector must keep drawing while other windows are in front of it.
  backgroundThrottling: false,
  // The Paste button of the slide editor. Without it only the keys can paste.
  enableDeprecatedPaste: page === "operator",
});

export function createOperatorWindow(area: Rectangle): BrowserWindow {
  const width = Math.min(1200, area.width);
  const height = Math.min(800, area.height);
  const window = new BrowserWindow({
    x: area.x + Math.floor((area.width - width) / 2),
    y: area.y + Math.floor((area.height - height) / 2),
    width,
    height,
    minWidth: 800,
    minHeight: 500,
    title: en.appName,
    ...(icon && { icon }),
    backgroundColor: "#15181d",
    webPreferences: webPreferences("operator"),
  });
  open(window, "operator");
  return window;
}

/** Stays hidden until the page has drawn. Bounds fill a projector; without them it is a window. */
export function createOutputWindow(bounds: Rectangle | null, title: string): BrowserWindow {
  const window = new BrowserWindow({
    ...(bounds
      ? {
          ...bounds,
          frame: false,
          focusable: false,
          movable: false,
          resizable: false,
          minimizable: false,
          skipTaskbar: true,
          hasShadow: false,
          roundedCorners: false,
          enableLargerThanScreen: true,
        }
      : { width: 960, height: 540 }),
    show: false,
    title,
    ...(icon && { icon }),
    backgroundColor: "#000000",
    webPreferences: webPreferences("output"),
  });
  // Each screen has its own name. The page has only one.
  window.on("page-title-updated", (event) => event.preventDefault());
  if (bounds) window.setAlwaysOnTop(true, "screen-saver");
  open(window, "output");
  return window;
}

export function lockDownPages(): void {
  app.on("web-contents-created", (_created, contents) => {
    contents.setWindowOpenHandler(() => ({ action: "deny" }));
    contents.on("will-attach-webview", (event) => event.preventDefault());
    contents.on("will-navigate", (event) => {
      if (event.url !== contents.getURL()) event.preventDefault();
    });
  });
  const { defaultSession } = session;
  // Spelling dictionaries would be downloaded from the internet.
  defaultSession.setSpellCheckerEnabled(false);
  // Only the names of the fonts on this computer, so the operator can choose one.
  const isAllowed = (permission: string) => permission === "local-fonts";
  defaultSession.setPermissionCheckHandler((_contents, permission) => isAllowed(permission));
  defaultSession.setPermissionRequestHandler((_contents, permission, decide) => {
    decide(isAllowed(permission));
  });
  defaultSession.webRequest.onBeforeRequest(({ url }, decide) => {
    decide({ cancel: !isLocal(url) });
  });
}

function isLocal(url: string): boolean {
  if (url.startsWith("file:") || url.startsWith("devtools:")) return true;
  if (url.startsWith("bth-picture:") || url.startsWith("blob:")) return true;
  if (developmentServer === undefined) return false;
  return new URL(url).host === new URL(developmentServer).host;
}

function open(window: BrowserWindow, page: Page): void {
  window.webContents.on("render-process-gone", (_event, { reason }) => {
    if (reason !== "clean-exit" && !window.isDestroyed()) window.webContents.reload();
  });
  const loading = developmentServer
    ? window.loadURL(`${developmentServer}/${page}/index.html`)
    : window.loadFile(join(import.meta.dirname, `../renderer/${page}/index.html`));
  loading.catch((error: unknown) => {
    if (!window.isDestroyed()) console.error(`Could not load ${page}`, error);
  });
}
