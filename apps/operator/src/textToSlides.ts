import type { Slide } from "@bth/core";

export function textToSlides(text: string): Slide[] {
  return text
    .split(/\r?\n[^\S\n]*\r?\n/)
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part, index) => ({ id: `${index + 1}`, text: part, background: "#0a1632" }));
}
