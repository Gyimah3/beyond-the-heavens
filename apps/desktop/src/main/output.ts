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

/** Keeps the projector window on the chosen screen, and away from every other screen. */
export class Output {
  #options: OutputOptions;
  #choice: ProjectorChoice | null;
  #window: BrowserWindow | null = null;
  #placed = "";
  #blocker: number | null = null;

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
    const output = placement.mode === "hidden" ? placement.reason : "on";
    return { displays, choice: this.#choice, output };
  }

  choose(choice: ProjectorChoice | null): void {
    if (choice && !canChoose(this.#options.getDisplays(), choice)) {
      throw new Error("That screen cannot be used");
    }
    this.#choice = choice;
    this.update();
  }

  /** Call after screens change. */
  update(): void {
    const displays = this.#options.getDisplays();
    const placement = placeOutput(displays, this.#choice);
    if ("displayId" in placement) this.#follow(displays, placement.displayId);
    const placed = placement.mode === "fullscreen" ? `${placement.displayId}` : placement.mode;
    if (placed !== this.#placed) {
      this.#placed = placed;
      const old = this.#window;
      this.#window = null;
      if (placement.mode !== "hidden") this.#open(placement.mode === "fullscreen");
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
    // macOS hides every window of an app at once, which would show the desktop to the church.
    window.on("hide", () => {
      if (process.platform === "darwin" && this.#window === window) app.show();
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
    const bounds = this.#bounds();
    if (bounds) this.#window?.setBounds(bounds);
  }

  #bounds() {
    const id = Number(this.#placed);
    return screen.getAllDisplays().find((display) => display.id === id)?.bounds ?? null;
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
