import { join } from "node:path";
import { app, dialog, Menu, powerMonitor, screen } from "electron";
import type { BrowserWindow, MenuItemConstructorOptions } from "electron";
import { openBibles } from "@bth/content";
import { applyCommand, initialLiveState } from "@bth/core";
import { channels, projectorChoiceSchema } from "@bth/protocol";
import type { DisplayInfo } from "@bth/protocol";
import { en } from "@bth/ui/en";
import { handleMessages } from "./ipc";
import { createLookDesk } from "./lookDesk";
import { Output } from "./output";
import { allowPictureAddresses, servePictures } from "./pictures";
import { operatorDisplay } from "./projector";
import { createSongDesk } from "./songDesk";
import { openStorage } from "./storage";
import { x11Arguments } from "./x11";
import { createOperatorWindow, lockDownPages, showIconInDock } from "./windows";

const testFolder = process.env["BTH_USER_DATA"];
if (!app.isPackaged && testFolder) app.setPath("userData", testFolder);

/** Saved while something is live, so that the app can open ready to go on after a power cut. */
const LIVE_NOTE = "live";

allowPictureAddresses();

const x11 = x11Arguments(process.platform, process.env, process.argv);
if (x11) {
  // An AppImage runs from a temporary folder that disappears, so start its file again instead.
  const execPath = process.env["APPIMAGE"] ?? process.execPath;
  app.relaunch({ execPath, args: x11 });
  app.exit();
} else if (app.requestSingleInstanceLock()) {
  // Not awaited here: Electron only becomes ready after this file has finished loading.
  void app.whenReady().then(start);
} else {
  app.quit();
}

function start(): void {
  lockDownPages();
  showIconInDock();
  // The usual menu has Hide (Cmd+H), which would also hide the projector.
  const macMenu: MenuItemConstructorOptions = {
    label: app.name,
    submenu: [{ role: "about" }, { type: "separator" }, { role: "quit" }],
  };
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === "darwin" ? [macMenu] : []),
      { role: "editMenu" },
      { role: "windowMenu" },
    ]),
  );

  let live = initialLiveState;
  let operator: BrowserWindow | null = null;
  let mayQuit = false;
  let asking = false;

  const today = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time
  const storage = openStorage(app.getPath("userData"), today, (problem) => {
    operator?.webContents.send(channels.storageProblem, problem);
  });
  const { settings } = storage;
  // SQLite cannot read inside the app's own archive, so the Bibles lie beside it.
  const beside = (folder: string) =>
    app.isPackaged ? join(process.resourcesPath, folder) : join(import.meta.dirname, "..", folder);
  const bibles = openBibles(beside("bibles"));
  // Only a normal end takes this note away.
  const wasInterrupted = settings.get(LIVE_NOTE) === true;
  servePictures(storage.looks, beside("lessons"));
  const savedChoice = projectorChoiceSchema.nullable().safeParse(settings.get("projector"));

  const getDisplays = (): DisplayInfo[] => {
    const operatorAt = operator && screen.getDisplayMatching(operator.getBounds()).id;
    return screen.getAllDisplays().map(({ id, label, size }) => ({
      id,
      label,
      width: size.width,
      height: size.height,
      hasOperator: id === operatorAt,
    }));
  };

  const output = new Output({
    choice: savedChoice.success ? savedChoice.data : null,
    getDisplays,
    onChange: (status) => {
      // A window on this screen is for practice. Only a real projector comes back by itself.
      // Quitting closes the projector window too, but that is not a choice to forget.
      if (!mayQuit) {
        settings.set("projector", status.choice?.type === "display" ? status.choice : null);
      }
      operator?.webContents.send(channels.projector, status);
    },
  });

  const markUsed = (id: string) => {
    try {
      storage.songs.markUsed(id);
    } catch (error) {
      // Only the order of the list depends on it. The service goes on.
      console.error("Could not note that a song was used", error);
    }
  };

  handleMessages({
    operator: () => operator,
    output,
    getState: () => live,
    send: (command) => {
      const next = applyCommand(live, command);
      if (next === live) return;
      live = next;
      if (command.type === "goLive" && settings.get(LIVE_NOTE) !== true) {
        settings.set(LIVE_NOTE, true);
      }
      if (command.type === "goLive" && command.deck.kind === "song") {
        markUsed(command.deck.itemId);
      }
      for (const window of [output.window, operator]) {
        window?.webContents.send(channels.state, live);
      }
    },
    getDraft: () => {
      const draft = settings.get("draft");
      return typeof draft === "string" ? draft : "";
    },
    saveDraft: (text) => settings.set("draft", text),
    wasInterrupted,
    getStorageProblem: storage.problem,
    songs: createSongDesk(storage, () => operator, today),
    looks: createLookDesk(storage, beside("lessons"), () => operator),
    bibles,
    presentations: storage.presentations,
    lessons: storage.lessons,
    services: storage.services,
  });

  const askToQuit = async () => {
    if (asking || !operator) return;
    asking = true;
    const { response } = await dialog.showMessageBox(operator, {
      type: "question",
      message: en.quitWhileLive,
      buttons: [en.keepProjecting, en.quit],
      defaultId: 0,
      cancelId: 0,
    });
    asking = false;
    if (response !== 1) return;
    mayQuit = true;
    app.quit();
  };
  const guard = (event: { preventDefault: () => void }) => {
    if (mayQuit || !output.window) return;
    event.preventDefault();
    void askToQuit();
  };

  const primary = screen.getPrimaryDisplay();
  const openOn = operatorDisplay(getDisplays(), output.status.choice, primary.id);
  const display = screen.getAllDisplays().find(({ id }) => id === openOn) ?? primary;
  operator = createOperatorWindow(display.workArea);
  operator.on("close", guard);
  operator.on("closed", () => {
    operator = null;
    mayQuit = true;
    app.quit();
  });
  app.on("before-quit", guard);
  app.on("will-quit", () => {
    settings.set(LIVE_NOTE, false);
    storage.close();
    bibles.close();
  });
  app.on("second-instance", () => {
    if (operator?.isMinimized()) operator.restore();
    operator?.focus();
  });

  const operatorScreen = () => getDisplays().find(({ hasOperator }) => hasOperator)?.id;
  let lastScreen = operatorScreen();
  const screensChanged = () => {
    // Unplugging a screen moves the operator window too, without always telling us.
    lastScreen = operatorScreen();
    output.screensChanged();
  };
  const afterMove = () => {
    if (operatorScreen() !== lastScreen) screensChanged();
  };
  operator.on("move", afterMove);
  operator.on("hide", () => {
    if (process.platform === "darwin" && app.isHidden()) output.appHidden();
  });
  operator.on("resize", afterMove);
  operator.on("closed", () => output.stop());
  powerMonitor.on("resume", screensChanged);
  powerMonitor.on("unlock-screen", screensChanged);
  screen.on("display-added", screensChanged);
  screen.on("display-removed", screensChanged);
  screen.on("display-metrics-changed", screensChanged);
  output.update();
}
