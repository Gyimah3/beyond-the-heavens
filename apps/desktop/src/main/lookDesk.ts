import { randomUUID } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { dialog } from "electron";
import type { BrowserWindow } from "electron";
import { en } from "@bth/ui/en";
import { cleanFileName } from "./fileName";
import type { LookDesk } from "./ipc";
import type { Storage } from "./storage";
import { readThemeFile, writeThemeFile } from "./themeFile";

const LARGEST_VIDEO = 300_000_000;
const filters = [{ name: "Beyond Worship", extensions: ["bththeme"] }];

/** Everything the operator can do with themes and pictures. */
export function createLookDesk({ looks }: Storage, operator: () => BrowserWindow | null): LookDesk {
  return {
    themes: looks.themes,
    save: (theme) => {
      const saved = theme.id === "" ? { ...theme, id: randomUUID() } : theme;
      looks.saveTheme(saved);
      return saved;
    },
    remove: looks.removeTheme,
    pictures: looks.pictures,
    addPicture: async (picture) => {
      if ("bytes" in picture) return looks.addPicture(picture, picture.bytes);
      const { size } = await stat(picture.path);
      if (size > LARGEST_VIDEO) throw new Error("The video is too large");
      return looks.addPicture(picture, await readFile(picture.path));
    },
    removePicture: looks.removePicture,
    exportFile: async (theme) => {
      const window = operator();
      if (!window) return false;
      const { filePath } = await dialog.showSaveDialog(window, {
        title: en.exportTheme,
        defaultPath: `${cleanFileName(theme.name)}.bththeme`,
        filters,
      });
      if (!filePath) return false;
      writeThemeFile(filePath, theme, looks);
      return true;
    },
    importFile: async () => {
      const window = operator();
      if (!window) return null;
      const { filePaths } = await dialog.showOpenDialog(window, {
        title: en.importTheme,
        buttonLabel: en.importButton,
        filters,
        properties: ["openFile"],
      });
      return filePaths[0] ? readThemeFile(filePaths[0], looks) : null;
    },
  };
}
