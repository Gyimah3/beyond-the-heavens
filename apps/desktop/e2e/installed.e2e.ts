import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect, test } from "@playwright/test";
import { enterWorship, quickText, words } from "./app";

/** Drives the released program as a person gets it. Set BTH_PROGRAM to its full path. */
const program = process.env["BTH_PROGRAM"];
test.skip(program === undefined, "Needs an installed program");

test("the installed app starts and projects", async () => {
  const folder = mkdtempSync(join(tmpdir(), "bth-installed-"));
  const port = await freePort();
  const child = spawn(program!, [`--user-data-dir=${folder}`, `--remote-debugging-port=${port}`], {
    stdio: "ignore",
  });
  try {
    const connect = () => chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    let browser = await connect().catch(() => null);
    await expect
      .poll(
        async () => {
          browser ??= await connect().catch(() => null);
          return browser?.contexts()[0]?.pages().length ?? 0;
        },
        { timeout: 20_000 },
      )
      .toBe(1);
    const context = browser!.contexts()[0]!;
    const operator = context.pages()[0]!;
    await enterWorship(operator);
    await (await quickText(operator)).fill("Amazing grace");
    const opening = context.waitForEvent("page");
    await operator.getByLabel("Projector").selectOption("window");
    const output = await opening;
    await operator.getByRole("button", { name: "Go Live" }).click();
    await expect(words(output)).toHaveText("Amazing grace");
    await browser!.close();
  } finally {
    const exited = new Promise((resolve) => {
      child.once("exit", resolve);
    });
    child.kill("SIGKILL");
    await exited;
    rmSync(folder, { recursive: true, force: true, maxRetries: 10 });
  }
});

function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}
