import type { Size } from "@bth/core";

const usual: Size = { width: 1600, height: 900 };

/** How large a picture or video is, so that it keeps its shape on the slide. */
export async function sizeOfFile(file: File): Promise<Size> {
  const url = URL.createObjectURL(file);
  try {
    if (!file.type.startsWith("video/")) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return { width: image.naturalWidth || 1600, height: image.naturalHeight || 900 };
    }
    const video = document.createElement("video");
    video.preload = "metadata";
    video.src = url;
    return await new Promise<Size>((resolve) => {
      video.addEventListener("loadedmetadata", () =>
        resolve({ width: video.videoWidth || 1600, height: video.videoHeight || 900 }),
      );
      video.addEventListener("error", () => resolve(usual));
    });
  } catch {
    return usual;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** PowerPoint calls its pictures Slide1, Slide2 and Slide10. */
export const inOrderOfNames = (files: File[]) =>
  files.toSorted((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));

export const isPowerPoint = ({ name }: File) =>
  /\.(pptx|ppsx|potx|pptm|ppsm|potm|ppt|pps)$/i.test(name);
