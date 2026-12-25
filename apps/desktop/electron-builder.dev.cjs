// A development build: its own name and data, and open to Playwright, which release builds refuse.
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { load } = require("js-yaml");

const release = load(readFileSync(join(__dirname, "electron-builder.yml"), "utf8"));

module.exports = {
  ...release,
  appId: `${release.appId}.dev`,
  productName: `${release.productName} Dev`,
  linux: { ...release.linux, executableName: "beyond-worship-dev" },
  directories: { output: "dist-dev" },
  electronFuses: { ...release.electronFuses, enableNodeCliInspectArguments: true },
};
