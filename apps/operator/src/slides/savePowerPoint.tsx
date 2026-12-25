import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { drawPage, officeFont, sizeOf, veil, writePowerPoint } from "@bth/core";
import type { Design, DrawnObject, Look, OfficePicture, Page, Presentation, Size } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { ownPicture, PageView } from "@bth/ui";
import { promptFor } from "./useEditor";

const LARGEST_SIDE = 2560;
/** Backgrounds are painted with this many pixels for a point. */
const FINE = 2;

type Read = OperatorBridge["readPicture"];

export interface SavedFile {
  bytes: Uint8Array<ArrayBuffer>;
  /** A video here is a still picture in the file. */
  hasStills: boolean;
}

/** Makes a PowerPoint file that looks like the slides here. */
export async function savePowerPoint(
  presentation: Presentation,
  design: Design,
  read: Read,
): Promise<SavedFile> {
  await document.fonts.ready;
  const fits = measureFits(presentation, design);
  let hasStills = false;
  const open = async (id: string) => {
    const content = await contentOf(id, read);
    if (content?.type.startsWith("video/")) hasStills = true;
    return content;
  };
  const bytes = await writePowerPoint({
    presentation,
    design,
    prompt: promptFor,
    fit: (slide, object) => fits.get(`${slide} ${object}`) ?? 1,
    picture: async (id) => {
      const content = await open(id);
      return content && toOffice(content);
    },
    background: async (look, size) => {
      if (!look.picture && !look.glow) return null;
      return paint(look, size, look.picture ? await open(look.picture) : null);
    },
  });
  return { bytes, hasStills };
}

/** With the letters that the file will have, which are a little wider or narrower than ours. */
function inOfficeFonts(object: DrawnObject): DrawnObject[] {
  if (object.kind !== "box" || !object.text) return [];
  const paragraphs = object.text.paragraphs.map((paragraph) => ({
    ...paragraph,
    runs: paragraph.runs.map((run) => ({ ...run, font: officeFont(run.font) })),
  }));
  return [{ ...object, text: { ...object.text, paragraphs } }];
}

/** Lays out every page once, out of sight, because only a page knows when words are too many. */
function measureFits(presentation: Presentation, design: Design): Map<string, number> {
  const fits = new Map<string, number>();
  const size = sizeOf(presentation);
  const room = document.createElement("div");
  room.style.cssText = `position:fixed;left:-20000px;width:${size.width}px;height:${size.height}px`;
  room.inert = true;
  document.body.append(room);
  const root = createRoot(room);
  try {
    for (const slide of presentation.slides) {
      const all = drawPage(slide, design, size);
      const words: Page = { ...all, objects: all.objects.flatMap(inOfficeFonts) };
      flushSync(() => root.render(<PageView key={slide.id} page={words} still />));
      for (const element of room.querySelectorAll<HTMLElement>("[data-object]")) {
        const lines = element.querySelector<HTMLElement>(".page-lines");
        const fit = Number(lines?.style.getPropertyValue("--fit") || 1);
        // A little less, because every program measures letters in its own way.
        if (fit !== 1) fits.set(`${slide.id} ${element.dataset["object"]}`, fit * 0.99);
      }
    }
  } finally {
    root.unmount();
    room.remove();
  }
  return fits;
}

async function contentOf(id: string, read: Read): Promise<Blob | null> {
  const own = await ownPicture(id);
  if (own) return own;
  const content = await read(id);
  return content && new Blob([content.bytes], { type: content.type });
}

interface Drawable {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

async function openPicture(content: Blob): Promise<Drawable> {
  if (!content.type.startsWith("video/")) {
    const bitmap = await createImageBitmap(content);
    const { width, height } = bitmap;
    return { source: bitmap, width, height, close: () => bitmap.close() };
  }
  const url = URL.createObjectURL(content);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  try {
    await new Promise<void>((resolve, reject) => {
      const failed = () => reject(new Error("A video cannot play"));
      video.addEventListener("loadeddata", () => resolve(), { once: true });
      video.addEventListener("error", failed, { once: true });
      video.src = url;
    });
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  const { videoWidth: width, videoHeight: height } = video;
  return { source: video, width, height, close: () => URL.revokeObjectURL(url) };
}

async function pack(canvas: OffscreenCanvas, type: "png" | "jpeg"): Promise<OfficePicture> {
  const { width, height } = canvas;
  const blob = await canvas.convertToBlob({ type: `image/${type}`, quality: 0.92 });
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type, width, height };
}

/** Older versions of Office do not know WebP. Only a picture that one can look through is a PNG. */
async function toOffice(content: Blob): Promise<OfficePicture | null> {
  try {
    const { source, width, height, close } = await openPicture(content);
    try {
      if (content.type === "image/gif") {
        return { bytes: new Uint8Array(await content.arrayBuffer()), type: "gif", width, height };
      }
      const scale = Math.min(1, LARGEST_SIDE / Math.max(width, height));
      const canvas = new OffscreenCanvas(
        Math.max(Math.round(width * scale), 1),
        Math.max(Math.round(height * scale), 1),
      );
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let isOpen = false;
      for (let index = 3; index < data.length && !isOpen; index += 4) isOpen = data[index]! < 255;
      return await pack(canvas, isOpen ? "png" : "jpeg");
    } finally {
      close();
    }
  } catch (error) {
    // One broken picture does not cost the whole file.
    console.error("Could not take a picture along", error);
    return null;
  }
}

/** What the Backdrop shows: the colour, the light from below, the picture and its cover. */
async function paint(look: Look, size: Size, content: Blob | null): Promise<OfficePicture> {
  const [width, height] = [Math.round(size.width * FINE), Math.round(size.height * FINE)];
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d")!;
  const cover = (style: string | CanvasGradient, opacity = 1) => {
    context.globalAlpha = opacity;
    context.fillStyle = style;
    context.fillRect(0, 0, width, height);
    context.globalAlpha = 1;
  };
  cover(look.background);
  if (look.glow && !look.picture) {
    const [x, y] = [width / 2, height * 1.3];
    const light = context.createRadialGradient(x, y, 0, x, y, Math.hypot(x, y));
    light.addColorStop(0, look.glow);
    light.addColorStop(0.45, `${look.glow}8c`);
    light.addColorStop(0.85, `${look.glow}00`);
    cover(light);
  }
  if (content) {
    try {
      const { source, width: across, height: down, close } = await openPicture(content);
      const scale = Math.max(width / across, height / down);
      const [w, h] = [across * scale, down * scale];
      context.drawImage(source, (width - w) / 2, (height - h) / 2, w, h);
      close();
      cover(veil(look.color), look.dim / 100);
    } catch (error) {
      console.error("Could not take a background along", error);
    }
  }
  return pack(canvas, "jpeg");
}
