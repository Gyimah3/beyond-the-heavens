import { execFileSync } from "node:child_process";
import { expect } from "@playwright/test";
import { show, test } from "./app";

/**
 * Runs with a virtual second monitor, made by scripts/two-screens.sh or two-screens.ps1. The
 * system itself takes it away and gives it back, as it does when somebody pulls the cable.
 */
test.skip(process.env["BTH_TWO_SCREENS"] === undefined, "Needs two screens");

const run = (program: string, ...options: string[]) =>
  execFileSync(program, options, { stdio: "inherit" });

const system =
  process.platform === "win32"
    ? {
        plugIn: () => run("pnputil", "/enable-device", "/deviceid", "Root\\MttVDD"),
        unplug: () => run("pnputil", "/disable-device", "/deviceid", "Root\\MttVDD"),
      }
    : {
        plugIn: () =>
          run("xrandr", "--output", "DUMMY1", "--mode", "1280x720", "--right-of", "DUMMY0"),
        unplug: () => run("xrandr", "--output", "DUMMY1", "--off"),
      };

test("the slide leaves with the projector and returns with it", async ({ launch }) => {
  test.setTimeout(90_000);
  const { electron, operator } = await launch();
  const bounds = () =>
    electron.evaluate(
      ({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.getTitle() === "Beyond Worship: Projector" && w.isVisible())
          ?.getBounds() ?? null,
    );
  const picker = operator.getByLabel("Projector");
  const second = await electron.evaluate(({ screen }) => {
    const primary = screen.getPrimaryDisplay().id;
    return screen.getAllDisplays().find(({ id }) => id !== primary) ?? null;
  });
  expect(second).not.toBeNull();
  await picker.selectOption(`${second!.id}`);
  await show(operator, "Amazing grace");
  // On Linux it is one row taller than the screen, so that no line of desktop shows. See Output.
  const extra = process.platform === "linux" ? 1 : 0;
  const onProjector = { ...second!.bounds, height: second!.bounds.height + extra };
  await expect.poll(bounds).toEqual(onProjector);

  for (let i = 0; i < 3; i += 1) {
    system.unplug();
    await expect(operator.getByRole("alert")).toContainText("not connected", { timeout: 15_000 });
    expect(await bounds()).toBeNull();
    system.plugIn();
    await expect.poll(bounds, { timeout: 15_000 }).toEqual(onProjector);
    await expect(operator.getByRole("alert")).toHaveCount(0);
  }
  const text = await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.getTitle() === "Beyond Worship: Projector")!
      .webContents.executeJavaScript("document.body.innerText"),
  );
  expect(text).toContain("Amazing grace");
});
