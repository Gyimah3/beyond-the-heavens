import { mediaLimits } from "@bth/protocol";
import { describe, expect, test } from "vitest";
import { fileProblem, kindOfFile } from "./lessonMedia";

const file = (name: string, type = "", size = 1000) => ({ name, type, size });

describe("files that a teacher chooses", () => {
  test("are known by their type, or by their name when the computer does not tell", () => {
    expect(kindOfFile(file("a.JPG"))).toBe("picture");
    expect(kindOfFile(file("a", "image/png"))).toBe("picture");
    expect(kindOfFile(file("a.gif", "image/gif"))).toBe("gif");
    expect(kindOfFile(file("a.mp4"))).toBe("video");
    expect(kindOfFile(file("a.webm", "video/webm"))).toBe("video");
    expect(kindOfFile(file("a.m4v", "video/x-m4v"))).toBe("video");
    expect(kindOfFile(file("a.mp3", "audio/mpeg"))).toBe("sound");
    expect(kindOfFile(file("memo.m4a"))).toBe("sound");
    for (const name of ["a.mov", "a.heic", "a.svg", "a.pdf", "a", "mp4"]) {
      expect(kindOfFile(file(name))).toBeNull();
    }
    // The name says more than a type that no computer here can show.
    expect(kindOfFile(file("a.mov", "video/quicktime"))).toBeNull();
  });

  test("are refused when they are of another kind or too large", () => {
    const visual = ["picture", "gif", "video"] as const;
    expect(fileProblem(file("a.jpg"), visual)).toBeNull();
    expect(fileProblem(file("a.mp3"), visual)).toContain("cannot be shown here");
    expect(fileProblem(file("a.mp4"), ["picture", "gif"])).toContain("cannot be shown here");
    expect(fileProblem(file("a.jpg"), ["sound"])).toContain("not a sound");
    expect(fileProblem(file("a.mp4", "", mediaLimits.video), visual)).toBeNull();
    expect(fileProblem(file("a.mp4", "", mediaLimits.video + 1), visual)).toContain("300 MB");
    expect(fileProblem(file("a.gif", "", mediaLimits.gif + 1), visual)).toContain("50 MB");
  });
});
