import type { Slide, Look } from "@bth/core";

export function textToSlides(text: string, look: Look): Slide[] {
  return text
    .split(/\r?\n[^\S\n]*\r?\n/)
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part, index) => ({ id: `${index + 1}`, text: part, look }));
}
