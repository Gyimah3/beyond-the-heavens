import { describe, expect, test } from "vitest";
import { cleanFont, percentOf, readColor, readPaint, readStroke, readTheme, styled } from "./paint";
import type { FileTheme } from "./paint";
import { parseXml } from "./xml";

const theme: FileTheme = {
  ...readTheme(null, { bg1: "dk1", tx1: "lt1" }, true),
  colors: { dk1: "#000000", lt1: "#ffffff", dk2: "#1f497d", lt2: "#eeece1", accent1: "#4f81bd" },
};
const color = (xml: string, of = theme, around?: { color: string; opacity: number }) =>
  readColor(parseXml(`<solidFill>${xml}</solidFill>`), of, around);
const scheme = (name: string, change = "") => `<schemeClr val="${name}">${change}</schemeClr>`;

describe("colours", () => {
  test.each([
    ['<srgbClr val="AABBCC"/>', "#aabbcc"],
    ['<srgbClr val="url(x)"/>', "#000000"],
    ['<sysClr val="window"/>', "#ffffff"],
    ['<sysClr val="windowText" lastClr="111111"/>', "#111111"],
    ['<prstClr val="navy"/>', "#000080"],
    ['<prstClr val="ltBlue"/>', "#8080ff"],
    ['<prstClr val="dkRed"/>', "#990000"],
    ['<prstClr val="papayaWhip"/>', "#808080"],
    ['<scrgbClr r="100000" g="0" b="0"/>', "#ff0000"],
    ['<scrgbClr r="100%" g="50%" b="0%"/>', "#ffbc00"],
    ['<hslClr hue="7200000" sat="100000" lum="50000"/>', "#00ff00"],
    // The jobs of dark and light are changed here, so white is the colour of words.
    [scheme("tx1"), "text"],
    [scheme("dk1"), "back"],
    [scheme("lt2"), "panel"],
    [scheme("accent1", '<lumMod val="75000"/>'), "accent1:-25"],
    [scheme("accent1", '<lumMod val="20000"/><lumOff val="80000"/>'), "accent1:80"],
    [scheme("bg1", '<tint val="75000"/>'), "#898989"],
    [scheme("tx1", '<shade val="50000"/>'), "#bcbcbc"],
    [scheme("accent1", "<gray/>"), "#868686"],
    [scheme("accent1", "<inv/>"), "#b07e42"],
    [scheme("accent1", '<lum val="0"/>'), "#000000"],
    [scheme("accent1", '<satMod val="0"/>'), "#868686"],
    [scheme("accent1", '<satOff val="-100000"/>'), "#868686"],
    ['<srgbClr val="FF0000"><hueOff val="7200000"/></srgbClr>', "#00ff00"],
    ['<srgbClr val="808080"><lumOff val="50000"/></srgbClr>', "#ffffff"],
  ])("%s", (xml, expected) => {
    expect(color(xml)).toEqual({ color: expected, opacity: 100 });
  });

  test("another master writes its colours out", () => {
    expect(color(scheme("accent1"), { ...theme, isMain: false })!.color).toBe("#4f81bd");
  });

  test("a style takes the colour that is around it", () => {
    expect(color(scheme("phClr"), theme, { color: "accent1", opacity: 50 })).toEqual({
      color: "accent1",
      opacity: 50,
    });
    expect(color(scheme("phClr"), theme, { color: "#123456", opacity: 100 })!.color).toBe(
      "#123456",
    );
    expect(color(scheme("phClr"))!.color).toBe("#000000");
  });

  test("nothing is no colour", () => {
    expect(color("<other/>")).toBeNull();
  });
});

test("fills: a pattern is one colour, and a gradient has two ends", () => {
  const paint = (xml: string) => readPaint(parseXml(`<spPr>${xml}</spPr>`), theme, undefined);
  const red = '<srgbClr val="FF0000"/>';
  expect(
    paint(`<pattFill><fgClr>${red}</fgClr><bgClr><srgbClr val="00FF00"/></bgClr></pattFill>`),
  ).toEqual({ fill: { color: "#00ff00" } });
  expect(paint(`<pattFill><fgClr>${red}</fgClr></pattFill>`)).toEqual({
    fill: { color: "#ff0000" },
  });
  expect(paint("<gradFill/>")).toBeNull();
  expect(paint("<solidFill/>")).toBeNull();
  expect(paint("<grpFill/>")).toBeNull();
  expect(paint("<ln/>")).toBeUndefined();
  expect(
    paint(
      `<gradFill><gsLst><gs pos="0"><srgbClr val="FF0000"><alpha val="0"/></srgbClr></gs><gs pos="100000">${red}</gs></gsLst></gradFill>`,
    ),
  ).toEqual({ fill: { color: "#ff0000", to: "#ff0000", angle: 90, opacity: 50 } });
});

test("lines without a colour are not there", () => {
  const stroke = (xml: string) => readStroke([undefined, parseXml(xml)], theme);
  expect(stroke("<ln/>")).toBeNull();
  expect(
    stroke('<ln><solidFill><srgbClr val="FF0000"/></solidFill><prstDash val="lgDash"/></ln>'),
  ).toEqual({ color: "#ff0000", width: 0.75, dash: "dash" });
  expect(styled([], undefined)).toBeUndefined();
});

test("numbers and fonts from strange hands", () => {
  expect(percentOf("40%")).toBe(0.4);
  expect(percentOf("x", 1)).toBe(1);
  expect(cleanFont('Arial"; background: url(x)')).toBe("Arial background: url(x)");
  expect(cleanFont(";")).toBeUndefined();
});
