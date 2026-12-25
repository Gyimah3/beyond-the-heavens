import { slideClipSchema } from "@bth/protocol";
import type { SlideClip } from "@bth/protocol";

const TYPE = "application/x-bth-slides";

export function writeClip(data: DataTransfer, clip: SlideClip, text: string): void {
  data.setData(TYPE, JSON.stringify(clip));
  data.setData("text/plain", text);
}

export interface Pasted {
  clip?: SlideClip;
  text: string;
  pictures: File[];
}

/** Only our own data, plain words and pictures. HTML from other programs is never looked at. */
export function readClip(data: DataTransfer): Pasted {
  const text = data.getData("text/plain").replace(/\r\n?/g, "\n").slice(0, 50_000);
  const pictures = [...data.files].filter(({ type }) => /^(image|video)\//.test(type));
  const own = data.getData(TYPE);
  if (own === "") return { text, pictures };
  try {
    const found = slideClipSchema.safeParse(JSON.parse(own));
    return found.success ? { clip: found.data, text, pictures: [] } : { text, pictures };
  } catch {
    return { text, pictures };
  }
}
