import { app, dialog, Menu, screen } from "electron";
import type { BrowserWindow } from "electron";
import { applyCommand, initialLiveState } from "@bth/core";
import { channels, projectorChoiceSchema } from "@bth/protocol";
import type { DisplayInfo } from "@bth/protocol";
import { en } from "@bth/ui/en";
import { handleMessages } from "./ipc";
import { Output } from "./output";
import { operatorDisplay } from "./projector";
import { openStorage } from "./storage";
import { createOperatorWindow, lockDownPages } from "./windows";

const testFolder = process.env["BTH_USER_DATA"];
if (!app.isPackaged && testFolder) app.setPath("userData", testFolder);

if (app.requestSingleInstanceLock()) {
  // Not awaited here: Electron only becomes ready after this file has finished loading.
  void app.whenReady().then(start);
} else {
  app.quit();
}

function start(): void {
  lockDownPages();
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      ...(process.platform === "darwin" ? [{ role: "appMenu" as const }] : []),
      { role: "editMenu" },
      { role: "windowMenu" },
    ]),
  );

  const today = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, local time
  const { settings, problem, close } = openStorage(app.getPath("userData"), today);
  const savedChoice = projectorChoiceSchema.nullable().safeParse(settings.get("projector"));

  let live = initialLiveState;
  let operator: BrowserWindow | null = null;
  let mayQuit = false;
  let asking = false;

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
      settings.set("projector", status.choice?.type === "display" ? status.choice : null);
      operator?.webContents.send(channels.projector, status);
    },
  });

  handleMessages({
    operator: () => operator,
    output,
    getState: () => live,
    send: (command) => {
      const next = applyCommand(live, command);
      if (next === live) return;
      live = next;
      for (const window of [output.window, operator]) {
        window?.webContents.send(channels.state, live);
      }
    },
    getDraft: () => {
      const draft = settings.get("draft");
      return typeof draft === "string" ? draft : "";
    },
    saveDraft: (text) => settings.set("draft", text),
    storageProblem: problem,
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
  app.on("will-quit", close);
  app.on("second-instance", () => {
    if (operator?.isMinimized()) operator.restore();
    operator?.focus();
  });

  const update = () => output.update();
  screen.on("display-added", update);
  screen.on("display-removed", update);
  screen.on("display-metrics-changed", update);
  update();
}
