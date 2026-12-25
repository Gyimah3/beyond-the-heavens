import type { Picture } from "@bth/core";
import { mediaLimits } from "@bth/protocol";
import type { AboutPicture, OperatorBridge } from "@bth/protocol";
import { en } from "@bth/ui/en";
import { nameOfFile, readPicture } from "./readPicture";

export type MediaKind = keyof typeof mediaLimits;

/** What every computer with this app can show or play. */
const kinds: Record<MediaKind, { types: string[]; endings: RegExp }> = {
  gif: { types: ["image/gif"], endings: /\.gif$/i },
  picture: {
    types: ["image/jpeg", "image/png", "image/webp", "image/bmp", "image/avif"],
    endings: /\.(jpe?g|png|webp|bmp|avif)$/i,
  },
  video: { types: ["video/mp4", "video/x-m4v", "video/webm"], endings: /\.(mp4|m4v|webm)$/i },
  sound: {
    types: ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/x-wav", "audio/ogg"],
    endings: /\.(mp3|m4a|wav|ogg|oga)$/i,
  },
};

export const filesOf = (...wanted: MediaKind[]) =>
  wanted
    .flatMap((kind) => [
      ...kinds[kind].types,
      ...kinds[kind].endings.source
        .slice(3, -2)
        .replace("jpe?g", "jpeg|jpg")
        .split("|")
        .map((end) => `.${end}`),
    ])
    .join(",");

type FileFacts = Pick<File, "name" | "type" | "size">;

export function kindOfFile({ name, type }: FileFacts): MediaKind | null {
  const all = Object.entries(kinds) as [MediaKind, (typeof kinds)[MediaKind]][];
  const found = all.find(([, { types, endings }]) =>
    type === "" ? endings.test(name) : types.includes(type),
  );
  return found?.[0] ?? null;
}

/** Says in plain words why a file cannot be used, before the slow work starts. */
export function fileProblem(file: FileFacts, wanted: readonly MediaKind[]): string | null {
  const problems = en.mediaProblems;
  const kind = kindOfFile(file);
  if (!kind || !wanted.includes(kind)) {
    const isSound = wanted.includes("sound");
    return (isSound ? problems.unsupportedSound : problems.unsupportedPicture)(file.name);
  }
  const most = mediaLimits[kind];
  return file.size > most ? problems.tooLarge(file.name, most / 1_000_000) : null;
}

/** Its message is for the teacher. */
export class MediaProblem extends Error {}

export type KeepPicture = (about: AboutPicture, source: Uint8Array | File) => Promise<Picture>;

async function readOrExplain<Read>(file: File, read: () => Promise<Read>): Promise<Read> {
  try {
    return await read();
  } catch (error) {
    console.error("Could not read a file", error);
    throw new MediaProblem(en.mediaProblems.damaged(file.name), { cause: error });
  }
}

async function keepOrExplain<Kept>(file: File, keep: () => Promise<Kept>): Promise<Kept> {
  try {
    return await keep();
  } catch (error) {
    console.error("Could not keep a file", error);
    // The main process looks at how a file begins, which tells more than its name.
    const isOther = error instanceof Error && error.message.includes("This is not");
    const { damaged, notKept } = en.mediaProblems;
    throw new MediaProblem((isOther ? damaged : notKept)(file.name), { cause: error });
  }
}

/** Copies a picture, GIF or video into the app and returns its id. */
export async function addLessonPicture(
  file: File,
  wanted: readonly MediaKind[],
  keep: KeepPicture,
): Promise<string> {
  const problem = fileProblem(file, wanted);
  if (problem) throw new MediaProblem(problem);
  const { about, source } = await readOrExplain(file, () => readPicture(file));
  return (await keepOrExplain(file, () => keep(about, source))).id;
}

export async function addLessonSound(
  file: File,
  bridge: OperatorBridge,
): Promise<{ id: string; name: string }> {
  const problem = fileProblem(file, ["sound"]);
  if (problem) throw new MediaProblem(problem);
  await readOrExplain(file, () => tryToPlay(file));
  const id = await keepOrExplain(file, () => bridge.addSound(file));
  return { id, name: nameOfFile(file.name).slice(0, 200) };
}

async function tryToPlay(file: File): Promise<void> {
  const url = URL.createObjectURL(file);
  const audio = new Audio();
  try {
    await new Promise<void>((resolve, reject) => {
      audio.addEventListener("loadeddata", () => resolve(), { once: true });
      audio.addEventListener("error", () => reject(new Error("This sound cannot play")), {
        once: true,
      });
      audio.src = url;
    });
  } finally {
    audio.removeAttribute("src");
    audio.load();
    URL.revokeObjectURL(url);
  }
}
