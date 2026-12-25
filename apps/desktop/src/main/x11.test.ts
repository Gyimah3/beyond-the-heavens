import { expect, test } from "vitest";
import { x11Arguments } from "./x11";

const both = { WAYLAND_DISPLAY: "wayland-0", DISPLAY: ":0" };

test("starts again with X11 on a Wayland desktop, keeping the arguments", () => {
  expect(x11Arguments("linux", both, ["app", "--x"])).toEqual(["--x", "--ozone-platform=x11"]);
});

test("does not start again twice, or against the user's own choice", () => {
  expect(x11Arguments("linux", both, ["app", "--ozone-platform=x11"])).toBeNull();
  expect(x11Arguments("linux", both, ["app", "--ozone-platform=wayland"])).toBeNull();
});

test("does nothing without both systems, or away from Linux", () => {
  expect(x11Arguments("linux", { DISPLAY: ":0" }, ["app"])).toBeNull();
  expect(x11Arguments("linux", { WAYLAND_DISPLAY: "wayland-0" }, ["app"])).toBeNull();
  expect(x11Arguments("win32", both, ["app"])).toBeNull();
});
