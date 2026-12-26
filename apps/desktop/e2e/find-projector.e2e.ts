import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { show, test } from "./app";
import { pretend } from "./screens";

const button = (place: Page | Locator, name: string) =>
  place.getByRole("button", { name, exact: true });

test("a projector that is plugged in is used with one click, never by itself", async ({
  launch,
}) => {
  const { electron, operator } = await launch();
  const windows = () =>
    electron.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length);
  await pretend(electron, { projector: 77, laptop: true });
  await expect(operator.getByText("Epson (1280 × 720) is plugged in.")).toBeVisible();
  expect(await windows()).toBe(1);
  await button(operator, "Use it as the projector").click();
  await expect(operator.getByLabel("Projector")).toHaveValue("77");
  await expect.poll(windows).toBe(2);
  await expect(operator.getByText("is plugged in.")).toHaveCount(0);
});

test("a second monitor that is no projector is offered only once", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77, laptop: true });
  await button(operator, "Not now").click();
  await expect(operator.getByText("is plugged in.")).toHaveCount(0);
  await pretend(electron, { projector: null, laptop: true });
  await pretend(electron, { projector: 77, laptop: true });
  await expect(operator.locator('option[value="77"]')).toHaveCount(1);
  await expect(operator.getByText("is plugged in.")).toHaveCount(0);
});

test("the screen of the laptop is never offered as the projector", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77, laptop: true, operatorOnProjector: true });
  await expect(operator.locator('option[value="77"]')).toBeDisabled();
  await expect(operator.getByText("is plugged in.")).toHaveCount(0);
});

test("another projector than last time is offered at once", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77, laptop: true });
  await button(operator, "Use it as the projector").click();
  await pretend(electron, { projector: null, laptop: true });
  await expect(operator.getByRole("alert")).toContainText("not connected");
  await pretend(electron, { projector: null, tvs: [88], laptop: true });
  await button(operator, "Use it as the projector").click();
  await expect(operator.getByLabel("Projector")).toHaveValue("88");
});

test("tells what to do when the computer cannot see the projector", async ({ launch }) => {
  const { electron, operator } = await launch();
  await electron.evaluate(({ shell }) => {
    const memory = globalThis as unknown as { opened: string[] };
    memory.opened = [];
    shell.openExternal = async (address) => void memory.opened.push(address);
  });
  await pretend(electron, { projector: null, laptop: true });
  const picker = operator.getByRole("combobox", { name: "Projector" });
  await picker.selectOption({ label: "My projector is not here…" });
  await expect(picker).toHaveValue("off");
  const help = operator.getByRole("region", { name: "Find the projector" });
  await expect(help).toContainText("the same as your own screen");
  if (process.platform !== "linux") {
    await button(help, "Open display settings").click();
    const opened = () =>
      electron.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);
    await expect.poll(opened).toHaveLength(1);
    expect((await opened())[0]).toMatch(
      /^(ms-settings:display|x-apple\.systempreferences:.*Displays)/,
    );
  }
  // As soon as the computer sees it, the next step comes by itself.
  await pretend(electron, { projector: 77, laptop: true });
  await expect(help).toHaveCount(0);
  await expect(button(operator, "Use it as the projector")).toBeVisible();
});

test("who goes live without a projector is led to it", async ({ launch }) => {
  const { electron, operator } = await launch();
  await pretend(electron, { projector: 77, laptop: true });
  await button(operator, "Not now").click();
  await show(operator, "Amazing grace");
  await button(operator, "Find the projector").click();
  // Refused before, but now someone looks for it.
  await button(operator, "Use it as the projector").click();
  await expect(operator.getByLabel("Projector")).toHaveValue("77");
  await expect(button(operator, "Find the projector")).toHaveCount(0);
});

test("the help fits in the smallest window", async ({ launch }) => {
  const { operator } = await launch();
  await operator.setViewportSize({ width: 800, height: 500 });
  await operator.getByLabel("Projector").selectOption({ label: "My projector is not here…" });
  const edge = (await operator.locator("section.library").boundingBox())!;
  const below = (await operator.locator("footer").boundingBox())!;
  expect(edge.y + edge.height).toBeLessThanOrEqual(below.y + 1);
  const last = button(operator, "New song");
  await last.scrollIntoViewIfNeeded();
  await last.click();
});
