import type { Frame } from "../slides/model";
import { arcSteps } from "./outline";

/** What the file counts lengths in: 12700 of them are a point. */
export const emu = (points: number): number => Math.round(points * 12_700);

/** Our outline of a shape, as a path of the file. Some programs do not scale it, so it has the size of the shape. */
export function customShape(
  path: string,
  { width, height }: Pick<Frame, "width" | "height">,
): string {
  const dot = (x: number, y: number) => `<a:pt x="${emu(x)}" y="${emu(y)}"/>`;
  const curve = (a: number, b: number, c: number, d: number, e: number, f: number) =>
    `<a:cubicBezTo>${dot(a, b)}${dot(c, d)}${dot(e, f)}</a:cubicBezTo>`;
  let [atX, atY] = [0, 0];
  const steps = [...path.matchAll(/([MLHVACZ])([^A-Z]*)/g)].map(([, letter, rest]) => {
    const n = (rest!.match(/-?[\d.]+/g) ?? []).map(Number);
    if (letter === "Z") return "<a:close/>";
    if (letter === "C") {
      [atX, atY] = [n[4]!, n[5]!];
      return curve(n[0]!, n[1]!, n[2]!, n[3]!, atX, atY);
    }
    if (letter === "A") {
      // Always half an ellipse, from one side to the other. Curves are understood everywhere, and
      // the arcs of the file are not.
      const [rx, ry, , , isClockwise, x, y] = n as [
        number,
        number,
        number,
        number,
        0 | 1,
        number,
        number,
      ];
      const start = x > atX ? 180 : 0;
      const center: [number, number] = [(atX + x) / 2, (atY + y) / 2];
      [atX, atY] = [x, y];
      return arcSteps(center, [rx, ry], start, isClockwise ? 180 : -180)
        .map(([, a, b, c, d, e, f]) => curve(a, b, c, d, e, f))
        .join("");
    }
    if (letter === "H") atX = n[0]!;
    else if (letter === "V") atY = n[0]!;
    else [atX, atY] = [n[0]!, n[1]!];
    return letter === "M"
      ? `<a:moveTo>${dot(atX, atY)}</a:moveTo>`
      : `<a:lnTo>${dot(atX, atY)}</a:lnTo>`;
  });
  return (
    `<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>` +
    `<a:path w="${Math.max(emu(width), 1)}" h="${Math.max(emu(height), 1)}">${steps.join("")}</a:path></a:pathLst></a:custGeom>`
  );
}
