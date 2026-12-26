import type { ElectronApplication } from "@playwright/test";

interface Pretend {
  projector: number | null;
  operatorOnProjector?: boolean;
  /** The ids of televisions that are plugged in too. All are called TV. */
  tvs?: number[];
  /** The projector is the only one that is not built into the computer, as on a laptop. */
  laptop?: boolean;
}

/** Pretends that a projector called Epson is plugged in, because test computers have one screen. */
export function pretend(electron: ElectronApplication, setup: Pretend): Promise<void> {
  return electron.evaluate(
    ({ screen, BrowserWindow }, { projector, operatorOnProjector, tvs = [], laptop }) => {
      const memory = globalThis as unknown as { realScreens?: () => Electron.Display[] };
      memory.realScreens ??= screen.getAllDisplays.bind(screen);
      const real = memory.realScreens()[0]!;
      const own = { ...real, internal: laptop ?? real.internal };
      const size = { width: 1280, height: 720 };
      const area = { x: own.bounds.x + own.bounds.width, y: own.bounds.y, ...size };
      const epson = {
        ...own,
        id: projector ?? 0,
        label: "Epson",
        size,
        bounds: area,
        internal: false,
      };
      const before = screen.getAllDisplays().length;
      const televisions = tvs.map((id, place) => {
        const bounds = { ...area, x: area.x + size.width * (place + 1) };
        return { ...own, id, label: "TV", size, bounds, internal: false };
      });
      const displays = [own, ...(projector === null ? [] : [epson]), ...televisions];
      screen.getAllDisplays = () => displays;
      screen.getDisplayMatching = () => (operatorOnProjector ? epson : own);
      if (displays.length > before) screen.emit("display-added", {}, epson);
      else if (displays.length < before) screen.emit("display-removed", {}, epson);
      else
        BrowserWindow.getAllWindows()
          .find((w) => w.getTitle() === "Beyond Worship")
          ?.emit("move");
    },
    setup,
  );
}
