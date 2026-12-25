import { app, powerSaveBlocker, screen } from "electron";
import type { BrowserWindow } from "electron";
import type { DisplayInfo, ProjectorChoice, ProjectorStatus } from "@bth/protocol";
import { canChoose, placeOutput } from "./projector";
import { createOutputWindow } from "./windows";

interface OutputOptions {
  choice: ProjectorChoice | null;
  getDisplays: () => DisplayInfo[];
  onChange: (status: ProjectorStatus) => void;
}

/** Screens come and go several times while a cable is pushed in, so wait before returning. */
const RETURN_DELAY = 1000;
/** Windows sometimes places a window wrongly when screens differ in scaling. Check at these times. */
const PLACEMENT_CHECKS = [50, 250, 1000];
/** How often to ask a hidden app to come back, and how long it must then stay in sight. */
const SHOW_AGAIN = 100;
const SHOWN_CHECKS = 20;

/** Keeps the projector window on the chosen screen, and away from every other screen. */
export class Output {
  #options: OutputOptions;
  #choice: ProjectorChoice | null;
  #window: BrowserWindow | null = null;
  #placed = "";
  #blocker: number | null = null;
  #returning: NodeJS.Timeout | undefined;
  #checks: NodeJS.Timeout[] = [];
  #showing: NodeJS.Timeout | undefined;

  constructor(options: OutputOptions) {
    this.#options = options;
    this.#choice = options.choice;
  }

  get window(): BrowserWindow | null {
    return this.#window;
  }

  get status(): ProjectorStatus {
    const displays = this.#options.getDisplays();
    const placement = placeOutput(displays, this.#choice);
    const waiting = this.#window ? "on" : "disconnected";
    const output = placement.mode === "hidden" ? placement.reason : waiting;
    return { displays, choice: this.#choice, output };
  }

  choose(choice: ProjectorChoice | null): void {
    if (choice && !canChoose(this.#options.getDisplays(), choice)) {
      throw new Error("That screen cannot be used");
    }
    this.#choice = choice;
    this.update();
  }

  /** Call after screens or the operator window change: hides at once, returns when all is calm. */
  screensChanged(): void {
    this.#update(false);
    clearTimeout(this.#returning);
    this.#returning = setTimeout(() => this.update(), RETURN_DELAY);
  }

  update(): void {
    this.#update(true);
  }

  /** Call when the app ends. */
  stop(): void {
    clearTimeout(this.#returning);
    for (const check of this.#checks) clearTimeout(check);
    clearInterval(this.#showing);
  }

  #update(mayOpen: boolean): void {
    const displays = this.#options.getDisplays();
    const placement = placeOutput(displays, this.#choice);
    if ("displayId" in placement) this.#follow(displays, placement.displayId);
    const placed = placement.mode === "fullscreen" ? `${placement.displayId}` : placement.mode;
    if (placed !== this.#placed) {
      const isOpening = placement.mode !== "hidden" && mayOpen;
      this.#placed = isOpening ? placed : "hidden";
      const old = this.#window;
      this.#window = null;
      if (isOpening) this.#open(placement.mode === "fullscreen");
      old?.destroy();
    }
    this.#fill();
    this.#keepAwake(this.#window !== null);
    this.#options.onChange(this.status);
  }

  /** The page has drawn its first picture. */
  show(): void {
    if (!this.#window || this.#window.isVisible()) return;
    this.#window.showInactive();
    this.#fill();
  }

  /**
   * Call when any window hides. macOS hides every window of an app at once, which would show the
   * desktop to the church, and does not always tell the projector window about it.
   */
  appHidden(): void {
    if (process.platform !== "darwin" || !this.#window) return;
    app.show();
    // A busy Mac can ignore that, so ask until the projector is back and stays.
    clearInterval(this.#showing);
    let seen = 0;
    this.#showing = setInterval(() => {
      const isBack = !this.#window || (!app.isHidden() && this.#window.isVisible());
      seen = isBack ? seen + 1 : 0;
      if (!isBack) app.show();
      if (seen >= SHOWN_CHECKS) clearInterval(this.#showing);
    }, SHOW_AGAIN);
  }

  /** A replugged projector can have a new id, so remember it as it is now. */
  #follow(displays: DisplayInfo[], displayId: number): void {
    const display = displays.find(({ id }) => id === displayId);
    if (!display) return;
    const { id, label, width, height } = display;
    this.#choice = { type: "display", id, label, width, height };
  }

  #open(fullscreen: boolean): void {
    const window = createOutputWindow(fullscreen ? this.#bounds() : null);
    this.#window = window;
    window.on("hide", () => {
      if (this.#window === window) this.appHidden();
    });
    window.on("closed", () => {
      // Closed by the operator, not by us: treat it as turning the projector off.
      if (this.#window !== window) return;
      this.#window = null;
      this.#placed = "";
      this.choose(null);
    });
  }

  #fill(): void {
    for (const check of this.#checks) clearTimeout(check);
    this.#place();
    this.#checks = PLACEMENT_CHECKS.map((delay) => setTimeout(() => this.#place(), delay));
  }

  #place(): void {
    const wanted = this.#bounds();
    if (!wanted || !this.#window) return;
    const now = this.#window.getBounds();
    const isPlaced =
      now.x === wanted.x &&
      now.y === wanted.y &&
      now.width === wanted.width &&
      now.height === wanted.height;
    if (!isPlaced) this.#window.setBounds(wanted);
  }

  #bounds() {
    const id = Number(this.#placed);
    const bounds = screen.getAllDisplays().find((display) => display.id === id)?.bounds;
    if (!bounds) return null;
    // On Linux, Chromium makes a window of exactly the screen's size one pixel smaller, which
    // leaves a line of desktop showing. One extra row avoids that and falls off the screen.
    return process.platform === "linux" ? { ...bounds, height: bounds.height + 1 } : bounds;
  }

  #keepAwake(on: boolean): void {
    if (on && this.#blocker === null) {
      this.#blocker = powerSaveBlocker.start("prevent-display-sleep");
    } else if (!on && this.#blocker !== null) {
      powerSaveBlocker.stop(this.#blocker);
      this.#blocker = null;
    }
  }
}
