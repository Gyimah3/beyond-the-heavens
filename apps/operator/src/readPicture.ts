import type { Brightness } from "@bth/core";
import type { AboutPicture } from "@bth/protocol";

/** Enough for a 4K projector. Larger pictures only make the app slow. */
const LARGEST_WIDTH = 3840;
const LARGEST_HEIGHT = 2160;
const SAMPLE = { width: 64, height: 36 };
/** Where in a video to look, because it may start with a dark moment. */
const MOMENTS = [0, 0.25, 0.5, 0.75];

export const stillPictures = "image/*";
export const pictureFiles = "image/*,video/mp4,video/webm";

export interface ReadPicture {
  about: AboutPicture;
  /** A copy made here for a still picture. A video or GIF is kept as it is. */
  source: Uint8Array | File;
}

/** Fails when this computer cannot show the file. */
export async function readPicture(file: File): Promise<ReadPicture> {
  const name = nameOfFile(file.name);
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("video/") || /\.(mp4|m4v|webm)$/i.test(file.name)) {
      return { about: { name, ...(await measureVideo(url)) }, source: file };
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    const about = { name, ...measure(image) };
    if (file.type === "image/gif") return { about, source: file };
    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, LARGEST_WIDTH / naturalWidth, LARGEST_HEIGHT / naturalHeight);
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(naturalWidth * scale)),
      Math.max(1, Math.round(naturalHeight * scale)),
    );
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Drawing it again also leaves out where and when a photo was taken.
    const copy = await canvas.convertToBlob({ type: "image/webp", quality: 0.9 });
    return { about, source: new Uint8Array(await copy.arrayBuffer()) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function measureVideo(url: string): Promise<Brightness> {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  const once = (event: string) =>
    new Promise<void>((resolve, reject) => {
      video.addEventListener(event, () => resolve(), { once: true });
      video.addEventListener("error", () => reject(new Error("This video cannot play")), {
        once: true,
      });
    });
  const loaded = once("loadeddata");
  video.src = url;
  await loaded;
  if (video.videoWidth === 0) throw new Error("This file has sound only");
  const parts: Brightness[] = [];
  for (const moment of MOMENTS) {
    if (moment > 0) {
      if (!Number.isFinite(video.duration)) break;
      const moved = once("seeked");
      video.currentTime = video.duration * moment;
      await moved;
    }
    parts.push(measure(video));
  }
  video.removeAttribute("src");
  video.load();
  return {
    darkest: Math.min(...parts.map(({ darkest }) => darkest)),
    brightest: Math.max(...parts.map(({ brightest }) => brightest)),
  };
}

function measure(picture: HTMLImageElement | HTMLVideoElement): Brightness {
  const { width, height } = SAMPLE;
  const context = new OffscreenCanvas(width, height).getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, 0, 0, width, height);
  return brightnessOf(context.getImageData(0, 0, width, height).data);
}

/** Takes red, green, blue and alpha of every dot, from 0 to 255. */
export function brightnessOf(dots: ArrayLike<number>): Brightness {
  const lights: number[] = [];
  const light = (value: number) => {
    const part = value / 255;
    return part <= 0.040_45 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  };
  for (let at = 0; at < dots.length; at += 4) {
    if (dots[at + 3]! < 128) continue;
    lights.push(
      0.2126 * light(dots[at]!) + 0.7152 * light(dots[at + 1]!) + 0.0722 * light(dots[at + 2]!),
    );
  }
  if (lights.length === 0) return { darkest: 0, brightest: 1 };
  lights.sort((a, b) => a - b);
  const at = (part: number) => lights[Math.round((lights.length - 1) * part)]!;
  return { darkest: at(0.05), brightest: at(0.95) };
}

export function nameOfFile(name: string): string {
  const clean = name
    .replace(/\.[^.]*$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
  return clean || "Picture";
}
