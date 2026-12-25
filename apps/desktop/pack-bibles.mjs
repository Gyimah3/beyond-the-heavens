// Makes out/bibles, which the app reads, from the texts in packages/content/bibles.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { runnerImport } from "vite";

const content = resolve(import.meta.dirname, "../../packages/content");
const source = join(content, "bibles");
const target = resolve(import.meta.dirname, "out/bibles");
const writer = join(content, "src/bibles.ts");
const { writeBible } = (await runnerImport(writer)).module;

mkdirSync(target, { recursive: true });
const names = readdirSync(source).map((file) => basename(file, ".txt"));
for (const old of readdirSync(target)) {
  if (!names.includes(basename(old, ".db"))) rmSync(join(target, old));
}
const changed = (file) => statSync(file).mtimeMs;
for (const name of names) {
  const text = join(source, `${name}.txt`);
  const file = join(target, `${name}.db`);
  if (existsSync(file) && changed(file) > Math.max(changed(text), changed(writer))) continue;
  // Renamed at the end, so a build that was stopped never leaves half a Bible.
  writeBible(`${file}.partial`, readFileSync(text, "utf8"));
  renameSync(`${file}.partial`, file);
}
