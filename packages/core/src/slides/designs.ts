import { dimFor, findTheme, plainLook, starterPictures } from "../theme";
import type { Look, Theme } from "../theme";
import { paletteOf } from "./colors";
import type {
  BoxObject,
  Color,
  Design,
  Frame,
  Palette,
  PathStep,
  PictureObject,
  Presentation,
  Shape,
  SlideObject,
} from "./model";

/** Every look of the church is a design too: its background, and one colour and font for all words. */
export function designOf({ id, name, look }: Theme): Design {
  return {
    id,
    name,
    look,
    colors: paletteOf(look),
    fonts: { heading: look.font, body: look.font },
  };
}

const at = (x: number, y: number, width: number, height: number): Frame => ({
  x,
  y,
  width,
  height,
});

let count = 0;
const draw = (
  frame: Frame,
  color: Color,
  part: Partial<BoxObject> & { opacity?: number; to?: Color; angle?: number } = {},
): BoxObject => {
  const { opacity, to, angle, ...rest } = part;
  return {
    id: `${(count += 1)}`,
    kind: "box",
    shape: "rectangle",
    frame,
    words: [],
    fill: {
      color,
      ...(to && { to }),
      ...(angle !== undefined && { angle }),
      ...(opacity !== undefined && { opacity }),
    },
    ...rest,
  };
};

const outline = (frame: Frame, shape: Shape, color: Color, width: number): BoxObject => {
  const { fill: _fill, ...rest } = draw(frame, color, { shape });
  return { ...rest, stroke: { color, width } };
};

const photo = (frame: Frame, picture: string, part: Partial<PictureObject>): PictureObject => ({
  id: `${(count += 1)}`,
  kind: "picture",
  frame,
  picture,
  fit: "cover",
  ...part,
});

/** A leaf that points up. */
const leaf: PathStep[] = [
  ["M", 0.5, 0],
  ["C", 0.95, 0.3, 1, 0.7, 0.5, 1],
  ["C", 0, 0.7, 0.05, 0.3, 0.5, 0],
  ["Z"],
];

const hill = (left: number, top: number, right: number): PathStep[] => [
  ["M", 0, left],
  ["C", 0.3, top, 0.62, top, 1, right],
  ["L", 1, 1],
  ["L", 0, 1],
  ["Z"],
];

/** A branch with leaves on both sides, from the bottom of its frame to the top. */
function branch({ x, y, width, height }: Frame, color: Color, turned: number): SlideObject[] {
  const pairs = 5;
  const angle = (turned * Math.PI) / 180;
  const middle = { x: x + width / 2, y: y + height / 2 };
  const put = (dx: number, dy: number, w: number, h: number): Frame => {
    const cx = middle.x + dx * Math.cos(angle) - dy * Math.sin(angle);
    const cy = middle.y + dx * Math.sin(angle) + dy * Math.cos(angle);
    return at(cx - w / 2, cy - h / 2, w, h);
  };
  const leaves = Array.from({ length: pairs }, (_, index) => {
    const part = index / pairs;
    const size = height * (0.3 - part * 0.1);
    const up = height * (0.38 - part * 0.74);
    return [-1, 1].map((side) => {
      const lean = side * (48 - part * 14);
      return draw(put(side * size * 0.42, up - size * 0.12 * side, size * 0.42, size), color, {
        path: leaf,
        rotation: (lean + turned + 360) % 360,
        opacity: 78 + part * 18,
      });
    });
  });
  const stem = draw(put(0, height * 0.02, 2.4, height * 0.96), color, {
    rotation: (turned + 360) % 360,
  });
  const tip = draw(put(0, -height * 0.5, height * 0.085, height * 0.21), color, {
    path: leaf,
    rotation: (turned + 360) % 360,
  });
  return [stem, ...leaves.flat(), tip];
}

type DesignPart = Omit<Design, "id" | "look" | "colors"> & {
  look?: Partial<Look>;
  colors: Palette;
};

function make(id: string, { look, ...part }: DesignPart): Design {
  const { back, text } = part.colors;
  const plain: Look = {
    ...plainLook,
    background: back,
    color: text,
    bold: false,
    font: part.fonts.body,
    align: "left",
    ...look,
  };
  const picture = starterPictures.find((one) => one.id === plain.picture);
  const whole = picture ? { ...plain, dim: Math.max(plain.dim, dimFor(plain, picture)) } : plain;
  return { id: `design:${id}`, look: whole, ...part };
}

const veilAll = (color: string, opacity: number) => draw(at(0, 0, 960, 540), color, { opacity });

/** All drawn by us. The pictures in them are the backgrounds that come with the app. */
export const builtInDesigns: Design[] = [
  make("daybreak", {
    name: "Daybreak",
    colors: {
      back: "#2b2350",
      text: "#ffffff",
      panel: "#3a3069",
      soft: "#f3dfd3",
      accent1: "#ffd27a",
      accent2: "#f7a072",
      accent3: "#a9c8ff",
      accent4: "#f3b6c6",
      accent5: "#b9e3c6",
      accent6: "#d8c2f5",
    },
    fonts: { heading: "serif", body: "clear" },
    heading: { bold: true },
    look: { picture: "starter:sunrise", shadow: true, drift: true },
    decor: {
      title: [draw(at(66, 428, 120, 5), "accent1")],
      section: [veilAll("#1a1438", 45), draw(at(82, 306, 90, 4), "accent1")],
      statement: [veilAll("#1a1438", 45)],
      side: [draw(at(432, 0, 528, 540), "#1a1438", { opacity: 78 })],
      picture: [veilAll("#120d28", 80)],
      all: [veilAll("#1a1438", 62), draw(at(62, 124, 84, 4), "accent1")],
    },
    slots: {
      title: {
        title: { frame: at(60, 150, 780, 262), anchor: "bottom", size: 70 },
        subtitle: { frame: at(60, 444, 780, 62), size: 28 },
      },
    },
  }),
  make("clear-day", {
    name: "Clear day",
    colors: {
      back: "#ffffff",
      text: "#0d1c40",
      panel: "#e6edfb",
      soft: "#4a5a83",
      accent1: "#1b45a8",
      accent2: "#0f7f8c",
      accent3: "#b4540a",
      accent4: "#7a3fb8",
      accent5: "#2c7a3f",
      accent6: "#b3264b",
    },
    fonts: { heading: "clear", body: "clear" },
    heading: { bold: true, color: "accent1" },
    decor: {
      title: [
        draw(at(0, 0, 960, 540), "#1b45a8", { to: "#0c2468", angle: 60 }),
        draw(at(560, -170, 620, 620), "#ffffff", { shape: "ellipse", opacity: 7 }),
        draw(at(690, 40, 420, 420), "#ffffff", { shape: "ellipse", opacity: 8 }),
        draw(at(64, 392, 96, 6), "#f4bd3f"),
      ],
      section: [
        draw(at(0, 0, 960, 540), "#1b45a8", { to: "#0c2468", angle: 60 }),
        draw(at(690, 40, 420, 420), "#ffffff", { shape: "ellipse", opacity: 8 }),
      ],
      statement: [draw(at(0, 0, 18, 540), "accent1"), draw(at(18, 0, 5, 540), "#f4bd3f")],
      side: [],
      picture: [],
      all: [draw(at(0, 0, 960, 12), "accent1"), draw(at(0, 12, 960, 3), "#f4bd3f")],
    },
    slots: {
      title: {
        title: { frame: at(60, 130, 720, 244), anchor: "bottom", color: "#ffffff", size: 68 },
        subtitle: { frame: at(60, 412, 720, 80), color: "#d5e0fb" },
      },
      section: {
        title: { color: "#ffffff" },
        subtitle: { color: "#d5e0fb" },
      },
    },
  }),
  make("chapel", {
    name: "Chapel",
    colors: {
      back: "#f7f2e8",
      text: "#2f2a24",
      panel: "#eae0cd",
      soft: "#655a4b",
      accent1: "#8a4b24",
      accent2: "#4f6238",
      accent3: "#8c6a12",
      accent4: "#7b2f3c",
      accent5: "#2f5f6b",
      accent6: "#5b4a7d",
    },
    fonts: { heading: "serif", body: "clear" },
    heading: { bold: true },
    decor: {
      title: [
        photo(at(612, 62, 288, 478), "starter:mountains", { shape: "arch" }),
        outline(at(598, 46, 316, 510), "arch", "accent3", 2),
        draw(at(66, 340, 70, 3), "accent3"),
      ],
      section: [
        outline(at(392, 46, 176, 100), "arch", "accent3", 2),
        outline(at(406, 60, 148, 86), "arch", "accent3", 1),
      ],
      statement: [outline(at(24, 24, 912, 492), "rectangle", "accent3", 1.5)],
      side: [],
      picture: [],
      all: [draw(at(66, 122, 70, 3), "accent3")],
    },
    slots: {
      title: {
        title: { frame: at(60, 96, 510, 230), size: 58, anchor: "bottom" },
        subtitle: { frame: at(60, 358, 510, 100), size: 26 },
      },
      section: {
        title: { align: "center" },
        subtitle: { align: "center" },
      },
      statement: { body: { align: "center" }, source: { align: "center" } },
    },
  }),
  make("living-water", {
    name: "Living water",
    colors: {
      back: "#0a3346",
      text: "#ffffff",
      panel: "#12485f",
      soft: "#cfe8ee",
      accent1: "#7fe0e6",
      accent2: "#ffd98a",
      accent3: "#a7c8ff",
      accent4: "#ffb8a1",
      accent5: "#b8ecc4",
      accent6: "#e0c8ff",
    },
    fonts: { heading: "clear", body: "clear" },
    heading: { bold: true },
    look: { picture: "scene:sea", shadow: true, align: "center" },
    decor: {
      title: [veilAll("#052230", 18)],
      side: [draw(at(432, 0, 528, 540), "#062a3a", { opacity: 82 })],
      picture: [veilAll("#031a25", 82)],
      all: [veilAll("#062a3a", 62), draw(at(0, 0, 10, 540), "accent1", { opacity: 85 })],
      section: [veilAll("#062a3a", 45)],
      statement: [veilAll("#062a3a", 45)],
    },
  }),
  make("olive", {
    name: "Olive branch",
    colors: {
      back: "#f3f5ea",
      text: "#25311f",
      panel: "#dfe6cd",
      soft: "#52603f",
      accent1: "#4a6b2a",
      accent2: "#8a5a14",
      accent3: "#2b6a5c",
      accent4: "#8c3f3a",
      accent5: "#3d5f8f",
      accent6: "#6f4a80",
    },
    fonts: { heading: "serif", body: "clear" },
    heading: { bold: true, color: "accent1" },
    decor: {
      title: [draw(at(650, 0, 310, 540), "panel"), ...branch(at(720, 70, 170, 400), "accent1", 14)],
      section: branch(at(440, 10, 80, 150), "accent1", 90),
      statement: [
        ...branch(at(48, 380, 90, 180), "accent1", 32),
        ...branch(at(822, -20, 90, 180), "accent1", 212),
      ],
      side: [],
      picture: [],
      all: branch(at(858, 378, 86, 176), "accent1", -18),
    },
    slots: {
      title: {
        title: { frame: at(60, 104, 560, 226), size: 60 },
        subtitle: { frame: at(60, 344, 560, 100), size: 28 },
      },
      section: { title: { align: "center" }, subtitle: { align: "center" } },
      statement: {
        body: { align: "center", frame: at(130, 76, 700, 310) },
        source: { align: "center" },
      },
      content: { body: { frame: at(60, 136, 790, 364) } },
    },
  }),
  make("blossom", {
    name: "Blossom",
    colors: {
      back: "#fcf3f0",
      text: "#4b2a33",
      panel: "#f3dcd7",
      soft: "#80535e",
      accent1: "#a8465a",
      accent2: "#8a6420",
      accent3: "#54703f",
      accent4: "#7b4a8a",
      accent5: "#38657d",
      accent6: "#9c4f28",
    },
    fonts: { heading: "serif", body: "clear" },
    heading: { color: "accent1" },
    decor: {
      title: [
        draw(at(-130, -170, 430, 430), "accent1", { shape: "ellipse", opacity: 12 }),
        draw(at(700, 300, 420, 420), "accent1", { shape: "ellipse", opacity: 14 }),
        draw(at(790, 210, 210, 210), "accent2", { shape: "ellipse", opacity: 12 }),
        outline(at(418, 58, 74, 74), "ellipse", "accent2", 4),
        outline(at(468, 58, 74, 74), "ellipse", "accent2", 4),
      ],
      side: [],
      picture: [],
      all: [
        draw(at(760, 360, 330, 330), "accent1", { shape: "ellipse", opacity: 10 }),
        draw(at(858, 300, 150, 150), "accent2", { shape: "ellipse", opacity: 9 }),
      ],
      statement: [
        draw(at(-130, -170, 430, 430), "accent1", { shape: "ellipse", opacity: 10 }),
        draw(at(700, 300, 420, 420), "accent1", { shape: "ellipse", opacity: 12 }),
      ],
      section: [draw(at(265, 55, 430, 430), "accent1", { shape: "ellipse", opacity: 10 })],
    },
    slots: {
      title: {
        title: { align: "center", frame: at(80, 150, 800, 170), size: 68 },
        subtitle: { align: "center", frame: at(80, 334, 800, 90) },
      },
      section: { title: { align: "center" }, subtitle: { align: "center" } },
      statement: { body: { align: "center" }, source: { align: "center" } },
    },
  }),
  make("bright", {
    name: "Bright",
    colors: {
      back: "#1a1040",
      text: "#ffffff",
      panel: "#2c1d63",
      soft: "#dcd3ff",
      accent1: "#ffd23f",
      accent2: "#ff7aa8",
      accent3: "#5ce1e6",
      accent4: "#9dff8a",
      accent5: "#ff9f5a",
      accent6: "#c3a6ff",
    },
    fonts: { heading: "clear", body: "clear" },
    heading: { bold: true },
    decor: {
      title: [
        draw(at(0, 0, 960, 540), "#5b1fd1", { to: "#e23a7a", angle: 25 }),
        draw(at(620, -140, 480, 480), "#ffd23f", { shape: "ellipse" }),
        draw(at(560, 300, 300, 300), "#5ce1e6", { shape: "ring", opacity: 90 }),
        draw(at(830, 380, 150, 150), "#1a1040", { shape: "ellipse", opacity: 60 }),
      ],
      section: [
        draw(at(0, 0, 960, 540), "#5b1fd1", { to: "#e23a7a", angle: 25 }),
        draw(at(780, -90, 300, 300), "#ffd23f", { shape: "ellipse" }),
      ],
      side: [],
      picture: [],
      all: [
        draw(at(0, 0, 960, 540), "#1a1040", { to: "#33186f", angle: 60 }),
        draw(at(864, -46, 150, 150), "accent1", { shape: "ellipse" }),
        draw(at(808, 58, 60, 60), "accent2", { shape: "ellipse" }),
      ],
      statement: [
        draw(at(0, 0, 960, 540), "#5b1fd1", { to: "#e23a7a", angle: 25 }),
        draw(at(-90, 380, 260, 260), "#5ce1e6", { shape: "ring", opacity: 80 }),
      ],
    },
    slots: {
      title: {
        title: { frame: at(56, 120, 560, 250), size: 74 },
        subtitle: { frame: at(56, 384, 520, 90), color: "#ffffff" },
      },
      section: {
        title: { frame: at(56, 150, 720, 150) },
        subtitle: { frame: at(56, 314, 720, 90) },
      },
      content: { title: { frame: at(60, 34, 730, 88) } },
      two: { title: { frame: at(60, 34, 730, 88) } },
      compare: { title: { frame: at(60, 34, 730, 88) } },
      heading: { title: { frame: at(60, 34, 730, 88) } },
      statement: { source: { color: "accent1" } },
    },
  }),
  make("harvest", {
    name: "Harvest",
    colors: {
      back: "#fff7e3",
      text: "#3a2410",
      panel: "#fbe6b5",
      soft: "#6f5230",
      accent1: "#a8480b",
      accent2: "#7d6a0c",
      accent3: "#4c6b2c",
      accent4: "#8f2f2f",
      accent5: "#2d6370",
      accent6: "#6d4488",
    },
    fonts: { heading: "clear", body: "clear" },
    heading: { bold: true, color: "accent1" },
    decor: {
      title: [
        draw(at(640, 70, 210, 210), "#f7b733", { shape: "ellipse" }),
        draw(at(0, 330, 960, 210), "#efc15a", { path: hill(0.45, -0.1, 0.35) }),
        draw(at(0, 390, 960, 150), "#dd8f2d", { path: hill(0.1, 0.9, 0.05) }),
        draw(at(0, 450, 960, 90), "#a8580f", { path: hill(0.5, -0.1, 0.75) }),
      ],
      section: [
        draw(at(0, 400, 960, 140), "#efc15a", { path: hill(0.45, -0.1, 0.35) }),
        draw(at(0, 450, 960, 90), "#dd8f2d", { path: hill(0.1, 0.9, 0.05) }),
      ],
      side: [],
      picture: [],
      all: [
        draw(at(0, 500, 960, 40), "#efc15a", { path: hill(0.45, -0.1, 0.35) }),
        draw(at(0, 514, 960, 26), "#dd8f2d", { path: hill(0.1, 0.9, 0.05) }),
      ],
    },
    slots: {
      title: {
        title: { frame: at(60, 60, 560, 200), size: 62 },
        subtitle: { frame: at(60, 268, 560, 70), size: 28 },
      },
      section: {
        title: { frame: at(80, 110, 800, 150) },
        subtitle: { frame: at(80, 272, 800, 90) },
      },
      content: { body: { frame: at(60, 136, 840, 350) } },
    },
  }),
  make("candle", {
    name: "Candlelight",
    colors: {
      back: "#24110a",
      text: "#fff6e9",
      panel: "#46261a",
      soft: "#f0d5b8",
      accent1: "#ffc56b",
      accent2: "#f39a6b",
      accent3: "#d9c7a0",
      accent4: "#f3b0a8",
      accent5: "#bcd3b0",
      accent6: "#cdbbe8",
    },
    fonts: { heading: "serif", body: "serif" },
    look: { picture: "scene:candlelight", shadow: true, align: "center" },
    decor: {
      title: [draw(at(430, 306, 100, 2.5), "accent1")],
      side: [draw(at(432, 0, 528, 540), "#1b0c06", { opacity: 80 })],
      picture: [veilAll("#120703", 80)],
      statement: [veilAll("#1b0c06", 30)],
      section: [veilAll("#1b0c06", 30)],
      all: [veilAll("#1b0c06", 58), draw(at(66, 122, 70, 2.5), "accent1")],
    },
  }),
  make("stillness", {
    name: "Stillness",
    colors: {
      back: "#1d2731",
      text: "#f4f6f8",
      panel: "#2f3d4a",
      soft: "#c8d2db",
      accent1: "#d8c08a",
      accent2: "#9fc0d6",
      accent3: "#b9cdb5",
      accent4: "#d9b3b3",
      accent5: "#c1b6de",
      accent6: "#e0c9a6",
    },
    fonts: { heading: "serif", body: "clear" },
    look: { picture: "starter:mountains", dim: 40, align: "center", shadow: true, drift: true },
    decor: {
      title: [
        outline(at(28, 28, 904, 484), "rectangle", "accent1", 1.2),
        draw(at(440, 306, 80, 2), "accent1"),
      ],
      side: [draw(at(432, 0, 528, 540), "#121a22", { opacity: 85 })],
      picture: [veilAll("#0b1016", 82)],
      statement: [veilAll("#121a22", 40)],
      section: [veilAll("#121a22", 40)],
      all: [veilAll("#121a22", 64)],
    },
  }),
];

/** What a presentation chose, or what came with its file, or the look of the church. */
export function findDesign(
  { theme, design }: Pick<Presentation, "theme" | "design">,
  themes: Theme[],
  church: string,
): Design {
  if (design && (theme === undefined || theme === design.id)) return design;
  return (
    builtInDesigns.find(({ id }) => id === theme) ?? designOf(findTheme(themes, theme, church))
  );
}
