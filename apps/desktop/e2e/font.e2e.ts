import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openOutput, show, test, words } from "./app";

/** The fonts that really drew the letters, also where one letter came from somewhere else. */
async function fontsOf(page: Page, selector: string) {
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
  return fonts.map(({ familyName, isCustomFont }) => ({
    family: familyName.replace(/ .*/, ""),
    comesWithApp: isCustomFont,
  }));
}

const inter = [{ family: "Inter", comesWithApp: true }];

test("every computer shows the same letters, also those of African languages", async ({
  launch,
}) => {
  const app = await launch();
  expect(await fontsOf(app.operator, "h1")).toEqual(inter);
  const output = await openOutput(app);
  // Twi, Ewe, Yoruba, Hausa and Igbo.
  await show(app.operator, "Ɔdɔ yɛ ŋutɔ ɖe ƒe ʋɔ ɣ\nỌlọ́run ẹ̀mí ṣe àwọn\nɓ ɗ ƙ ị ọ ụ ṅ");
  await expect(words(output)).toBeVisible();
  expect(await fontsOf(output, "[data-testid=slide-text]")).toEqual(inter);
});
