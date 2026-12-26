import type { BrowserWindow } from "electron";
import { FRONT, viewOf } from "@bth/core";
import type { ExtraScreen, Presentation, ScreenMessage, ScreenView, Theme } from "@bth/core";
import { en } from "@bth/ui/en";
import type {
  DisplayInfo,
  MoreScreen,
  OutputView,
  ProjectorChoice,
  ProjectorStatus,
  ScreensStatus,
} from "@bth/protocol";
import { Output } from "./output";
import { displaysFor, hasDisplay } from "./projector";

interface ScreensOptions {
  projector: ProjectorChoice | null;
  saved: MoreScreen[];
  getDisplays: () => DisplayInfo[];
  getThemes: () => Theme[];
  getChurchTheme: () => string;
  getPresentation: (id: string) => Presentation | null;
  onProjector: (status: ProjectorStatus) => void;
  onChange: (status: ScreensStatus) => void;
  /** Tells a window what it shows now. */
  onView: (window: BrowserWindow, view: OutputView) => void;
}

interface Extra {
  screen: ExtraScreen;
  output: Output;
  /** As it was when it was chosen. A change is only shown when the operator asks for it. */
  view: ScreenView;
}

/** How long the screens show their names. */
const NAMES_TIME = 6000;

/** The projector and all other screens. A display never belongs to two of them. */
export class Screens {
  readonly front: Output;
  #options: ScreensOptions;
  #extras: Extra[] = [];
  #message: ScreenMessage | null = null;
  #isNaming = false;
  #naming: NodeJS.Timeout | undefined;

  constructor(options: ScreensOptions) {
    this.#options = options;
    this.front = new Output({
      choice: options.projector,
      title: en.projectorTitle,
      getDisplays: options.getDisplays,
      mayUse: (displays, choice) => displaysFor(displays, choice, this.#choices(FRONT)),
      onChange: options.onProjector,
    });
    this.#extras = options.saved.map(({ choice, ...screen }) => this.#create(screen, choice));
  }

  get windows(): BrowserWindow[] {
    return this.#outputs().flatMap(({ window }) => window ?? []);
  }

  get status(): ScreensStatus {
    return {
      screens: this.#extras.map(({ screen, output, view }) => {
        const { choice, output: state } = output.status;
        const isChanged = JSON.stringify(this.#viewOf(screen)) !== JSON.stringify(view);
        return { ...screen, choice, output: state, view, isChanged };
      }),
      message: this.#message,
    };
  }

  /** What one window shows, or null when it is none of ours. */
  viewIn(window: BrowserWindow): OutputView | null {
    const isNamed = this.#isNaming;
    const messageOn = (id: string) => (this.#message?.on.includes(id) ? this.#message.text : null);
    if (window === this.front.window) {
      const name = isNamed ? en.projector : null;
      return { view: { shows: "same" }, message: messageOn(FRONT), name, loud: true };
    }
    const extra = this.#extras.find(({ output }) => output.window === window);
    if (!extra) return null;
    const { screen, view } = extra;
    const name = isNamed ? screen.name : null;
    return { view, message: messageOn(screen.id), name, loud: false };
  }

  /** The first picture of a window is drawn. */
  show(window: BrowserWindow): void {
    this.#outputs()
      .find((output) => output.window === window)
      ?.show();
  }

  chooseProjector(choice: ProjectorChoice | null): void {
    // The projector matters most, so another screen gives its display away.
    for (const { output } of this.#extras) {
      if (sharesDisplay(this.#options.getDisplays(), choice, output.choice)) output.choose(null);
    }
    this.front.choose(choice);
  }

  /** Adds, changes and removes screens, so that these are the ones there are. */
  set(wanted: MoreScreen[]): void {
    const before = this.#extras;
    this.#extras = wanted.map(({ choice: _choice, ...screen }) => {
      const old = before.find((extra) => extra.screen.id === screen.id);
      if (!old) return this.#create(screen, null);
      const showsOther =
        JSON.stringify(shownPart(old.screen)) !== JSON.stringify(shownPart(screen));
      return { ...old, screen, view: showsOther ? this.#viewOf(screen) : old.view };
    });
    for (const { screen, output } of before) {
      if (!this.#find(screen.id)) output.end();
    }
    try {
      for (const { id, choice } of wanted) {
        const { output, screen } = this.#find(id)!;
        output.rename(titleOf(screen));
        if (JSON.stringify(output.choice) !== JSON.stringify(choice)) output.choose(choice);
      }
    } finally {
      this.#changed();
    }
  }

  /** Shows the slides and themes as they are now. */
  refresh(id: string): void {
    const extra = this.#find(id);
    if (extra) extra.view = this.#viewOf(extra.screen);
    this.#changed();
  }

  say(message: ScreenMessage | null): void {
    this.#message = message;
    this.#changed();
  }

  showNames(): void {
    clearTimeout(this.#naming);
    this.#isNaming = true;
    this.#naming = setTimeout(() => {
      this.#isNaming = false;
      this.#changed();
    }, NAMES_TIME);
    this.#changed();
  }

  /** Slides or themes were saved. The operator sees that a screen shows an older version. */
  libraryChanged(): void {
    if (this.#extras.length > 0) this.#options.onChange(this.status);
  }

  update(): void {
    for (const output of this.#outputs()) output.update();
  }

  screensChanged(): void {
    for (const output of this.#outputs()) output.screensChanged();
  }

  appHidden(): void {
    for (const output of this.#outputs()) output.appHidden();
  }

  stop(): void {
    clearTimeout(this.#naming);
    for (const output of this.#outputs()) output.stop();
  }

  /** The projector first, so that it is the first to find its display. */
  #outputs(): Output[] {
    return [this.front, ...this.#extras.map(({ output }) => output)];
  }

  #find(id: string): Extra | undefined {
    return this.#extras.find(({ screen }) => screen.id === id);
  }

  #choices(except: string): (ProjectorChoice | null)[] {
    const others = this.#extras.filter(({ screen }) => screen.id !== except);
    return [
      ...(except === FRONT ? [] : [this.front.choice]),
      ...others.map(({ output }) => output.choice),
    ];
  }

  #create(screen: ExtraScreen, choice: ProjectorChoice | null): Extra {
    const output = new Output({
      choice,
      title: titleOf(screen),
      getDisplays: this.#options.getDisplays,
      mayUse: (displays, wanted) => displaysFor(displays, wanted, this.#choices(screen.id)),
      onChange: () => this.#options.onChange(this.status),
    });
    return { screen, output, view: this.#viewOf(screen) };
  }

  #viewOf(screen: ExtraScreen): ScreenView {
    const { getThemes, getChurchTheme, getPresentation } = this.#options;
    return viewOf(screen, {
      themes: getThemes(),
      churchTheme: getChurchTheme(),
      presentation: screen.slides === undefined ? null : getPresentation(screen.slides),
    });
  }

  #changed(): void {
    for (const window of this.windows) this.#options.onView(window, this.viewIn(window)!);
    this.#options.onChange(this.status);
  }
}

const titleOf = ({ name }: ExtraScreen) => en.screenTitle(name || en.screenWithoutName);

/** What decides its picture, without its name. */
const shownPart = ({ shows, theme, slides, seconds }: ExtraScreen) => [
  shows,
  theme,
  slides,
  seconds,
];

function sharesDisplay(
  displays: DisplayInfo[],
  one: ProjectorChoice | null,
  other: ProjectorChoice | null,
): boolean {
  const display = hasDisplay(displays, one);
  return display !== undefined && display === hasDisplay(displays, other);
}
