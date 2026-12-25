import { randomUUID } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import { dialog } from "electron";
import type { BrowserWindow } from "electron";
import { mediaLimits } from "@bth/protocol";
import { en } from "@bth/ui/en";
import { cleanFileName } from "./fileName";
import type { LookDesk } from "./ipc";
import { pictureFile, typeOfPicture } from "./pictures";
import type { Storage } from "./storage";
import { readThemeFile, writeThemeFile } from "./themeFile";

const filters = [{ name: "Beyond Worship", extensions: ["bththeme"] }];

async function readChosen(path: string, largest: number): Promise<Uint8Array> {
  const about = await stat(path);
  if (!about.isFile()) throw new Error("This is not a file");
  if (about.size > largest) throw new Error("The file is too large");
  return readFile(path);
}

/** Everything the operator can do with themes and pictures. */
export function createLookDesk(
  { looks }: Storage,
  lessonFolder: string,
  operator: () => BrowserWindow | null,
): LookDesk {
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
      return looks.addPicture(picture, await readChosen(picture.path, mediaLimits.video));
    },
    addSound: async ({ path }) => looks.addSound(await readChosen(path, mediaLimits.sound)),
    removePicture: looks.removePicture,
    readPicture: async (id) => {
      const file = pictureFile(looks, lessonFolder, id);
      if (!file) return null;
      try {
        return { bytes: new Uint8Array(await readFile(file)), type: typeOfPicture(file) };
      } catch (error) {
        console.error("Could not read a picture", error);
        return null;
      }
    },
    saveSlideFile: async ({ name, bytes }) => {
      const window = operator();
      if (!window) return false;
      const { filePath } = await dialog.showSaveDialog(window, {
        title: en.slideEditor.saveFile,
        defaultPath: `${cleanFileName(name)}.pptx`,
        filters: [{ name: "PowerPoint", extensions: ["pptx"] }],
      });
      if (!filePath) return false;
      await writeFile(filePath, bytes);
      return true;
    },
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
