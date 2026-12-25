import { execFileSync } from "node:child_process";
import { expect } from "@playwright/test";
import { show, test } from "./app";

/**
 * Runs on Linux with two virtual monitors, made by scripts/two-screens.sh. The system itself
 * takes the second one away and gives it back, as it does when somebody pulls the cable.
 */
test.skip(process.env["BTH_TWO_SCREENS"] === undefined, "Needs two screens");

const plugIn = () =>
  execFileSync("xrandr", ["--output", "DUMMY1", "--mode", "1280x720", "--right-of", "DUMMY0"]);
const unplug = () => execFileSync("xrandr", ["--output", "DUMMY1", "--off"]);

test("the slide leaves with the projector and returns with it", async ({ launch }) => {
  plugIn();
  const { electron, operator } = await launch();
  const bounds = () =>
    electron.evaluate(
      ({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()
          .find((w) => w.getTitle() === "Beyond Worship: Projector" && w.isVisible())
          ?.getBounds() ?? null,
    );
  const picker = operator.getByLabel("Projector");
  const second = picker.locator("option:not([disabled])", { hasText: "1280 × 720" });
  await expect(second).toHaveCount(1);
  await picker.selectOption((await second.getAttribute("value"))!);
  await show(operator, "Amazing grace");
  // One row taller than the screen, so that no line of desktop shows. See Output.
  const onProjector = { x: 1920, y: 0, width: 1280, height: 721 };
  await expect.poll(bounds).toEqual(onProjector);

  for (let i = 0; i < 3; i += 1) {
    unplug();
    await expect(operator.getByRole("alert")).toContainText("not connected");
    expect(await bounds()).toBeNull();
    plugIn();
    await expect.poll(bounds).toEqual(onProjector);
    await expect(operator.getByRole("alert")).toHaveCount(0);
  }
  const text = await electron.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((w) => w.getTitle() === "Beyond Worship: Projector")!
      .webContents.executeJavaScript("document.body.innerText"),
  );
  expect(text).toContain("Amazing grace");
});
