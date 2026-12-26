import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const latest = "https://github.com/Gyimah3/beyond-the-heavens/releases/latest/download/";
const linksIn = (page: string) =>
  [...page.matchAll(/\]\((https:[^)]+\/releases\/[^)]+)\)/g)].map(([, link]) => link);

const builder = read("../apps/desktop/electron-builder.yml");
const [mac, win, linux] = [...builder.matchAll(/artifactName: (.+)/g)].map(([, name]) => name);
const made = (name: string | undefined, arch: string, ext: string) =>
  `${latest}${name?.replace("${arch}", arch).replace("${ext}", ext)}`;
const sums = `${latest}SHA256SUMS.txt`;

test.each([
  ["windows", [made(win, "x64", "exe")]],
  ["macos", [made(mac, "arm64", "dmg"), made(mac, "x64", "dmg")]],
  // Each kind of Linux package has its own word for the same processor.
  ["linux", [made(linux, "amd64", "deb"), made(linux, "x86_64", "AppImage")]],
])("the download page for %s links to the files that we make", (system, files) => {
  expect(linksIn(read(`../docs/download/${system}.md`))).toEqual([...files, sums]);
  expect(read("../README.md")).toContain(`(docs/download/${system}.md)`);
});
