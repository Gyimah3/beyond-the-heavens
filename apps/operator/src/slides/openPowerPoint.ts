import { FileProblem, readPowerPoint, withMedia } from "@bth/core";
import type { Missing, Picture, Presentation } from "@bth/core";
import { en } from "@bth/ui/en";
import { nameOfFile } from "../readPicture";

const types: Record<string, string> = {
  svg: "image/svg+xml",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  jfif: "image/jpeg",
  gif: "image/gif",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
};

/** What came out of a file, and what did not. */
export interface OpenedFile {
  presentation: Presentation;
  missing: Missing[];
}

/** Reads a PowerPoint file and keeps its pictures with those of the app. */
export async function openPowerPoint(
  file: File,
  keepPicture: (picture: File) => Promise<Picture>,
): Promise<OpenedFile> {
  const read = await readPowerPoint(file, () => crypto.randomUUID());
  if (read.slides.length === 0) throw new FileProblem("other");
  const known = new Map<string, string>();
  for (const name of read.media) {
    const ending = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
    try {
      const content = await read.open(name);
      if (!content) continue;
      const type = types[ending] ?? `image/${ending}`;
      const title = name.slice(name.lastIndexOf("/") + 1);
      const picture = await keepPicture(new File([content], title, { type }));
      known.set(name, picture.id);
    } catch (error) {
      console.error("Could not keep a picture of the file", error);
    }
  }
  const { slides, design } = withMedia(read, known);
  return {
    presentation: {
      id: crypto.randomUUID(),
      title: nameOfFile(file.name),
      slides,
      size: read.size,
      design,
    },
    missing: withLost(read.missing, read, known),
  };
}

/** Adds the slides with a picture that this computer could not show. */
function withLost(
  missing: Missing[],
  { slides }: Pick<Presentation, "slides">,
  known: Map<string, string>,
): Missing[] {
  const lost = slides.flatMap(({ objects }, index) => {
    const isLost = objects.some(
      (object) => object.kind === "picture" && object.picture && !known.has(object.picture),
    );
    return isLost ? [index + 1] : [];
  });
  if (lost.length === 0) return missing;
  const before = missing.find(({ what }) => what === "picture")?.slides ?? [];
  const all = [...new Set([...before, ...lost])].toSorted((a, b) => a - b);
  return [{ what: "picture", slides: all }, ...missing.filter(({ what }) => what !== "picture")];
}

export function sayFileProblem(error: unknown): string {
  const { problems } = en.slideEditor.file;
  return error instanceof FileProblem ? problems[error.reason] : problems.damaged;
}

/** Asks for a file with the window of the computer. Null when someone changes their mind. */
export function askForPowerPoint(): Promise<File | null> {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".pptx,.ppsx,.potx,.pptm,.ppsm,.potm,.ppt";
  return new Promise((resolve) => {
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null));
    input.addEventListener("cancel", () => resolve(null));
    input.click();
  });
}
