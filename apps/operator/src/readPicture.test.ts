import { expect, test } from "vitest";
import { brightnessOf, nameOfFile } from "./readPicture";

const pixels = (...values: number[]) => values.flatMap((v) => [v, v, v, 255]);

test("finds the darkest and brightest parts, without single odd dots", () => {
  const picture = pixels(255, ...Array<number>(50).fill(0), ...Array<number>(50).fill(188), 255);
  const { darkest, brightest } = brightnessOf(picture);
  expect(darkest).toBe(0);
  expect(brightest).toBeCloseTo(0.5, 1);
});

test("see-through parts count as nothing", () => {
  expect(brightnessOf([255, 255, 255, 0, 0, 0, 0, 255])).toEqual({ darkest: 0, brightest: 0 });
  expect(brightnessOf([255, 255, 255, 0])).toEqual({ darkest: 0, brightest: 1 });
});

test("names a look after its file", () => {
  expect(nameOfFile("youth_camp-2026.final.JPG")).toBe("youth camp 2026.final");
  expect(nameOfFile(".png")).toBe("Picture");
});
