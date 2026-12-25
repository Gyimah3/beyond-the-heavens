import { outlinePath } from "@bth/core";
import type { Shape } from "@bth/core";

/** Drawn for this app on a square of 20. A path that starts with ! is filled. */
const drawings = {
  paste: ["M7 4H5v13h10V4h-2", "M7.5 2.8h5v2.6h-5z"],
  cut: [
    "M6 3l7.5 10.5M14 3L6.5 13.5",
    "M7 15.2a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM17 15.2a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
  ],
  copy: ["M7 6.5h9.5v11H7z", "M13 6.5v-4H3.5v11H7"],
  duplicate: ["M7 6.5h9.5v11H7z", "M13 6.5v-4H3.5v11H7", "M11.7 9.5v5M9.2 12h5"],
  bin: ["M3.5 5.5h13M8 5.5V3h4v2.5M5.2 5.5L6 17h8l.8-11.5M8.5 8.5v5.5M11.5 8.5v5.5"],
  slide: ["M2.5 4h15v12h-15z", "M10 7.2v5.6M7.2 10h5.6"],
  layout: ["M2.5 4h15v12h-15z", "M2.5 8h15M10 8v8"],
  larger: ["M2.5 16L7.5 4l5 12M4.2 12h6.6", "M15.5 9V4M13 6.5h5"],
  smaller: ["M3.5 16L7.5 6l4 10M4.9 12.5h5.2", "M13 6.5h5"],
  letters: ["M5 13L10 3l5 10M6.6 10h6.8"],
  erase: ["M3 16h14", "M7.5 16l-4-4L11 4l5 5-7 7"],
  bullets: ["M8 5h9M8 10h9M8 15h9", "!M3 4h2v2H3zM3 9h2v2H3zM3 14h2v2H3z"],
  numbers: ["M8.5 5h8.5M8.5 10h8.5M8.5 15h8.5", "M3 3.8l1.4-.8v4M2.8 13h2.4L3 16.5h2.4"],
  indent: ["M3 4h14M9 8h8M9 12h8M3 16h14M3 8l3 2-3 2z"],
  outdent: ["M3 4h14M9 8h8M9 12h8M3 16h14M6 8l-3 2 3 2z"],
  spacing: ["M9 5h8M9 10h8M9 15h8M4.5 3.5v13M2.5 5.5l2-2 2 2M2.5 14.5l2 2 2-2"],
  left: ["M3 4.5h14M3 8.2h9M3 11.9h14M3 15.6h9"],
  center: ["M3 4.5h14M5.5 8.2h9M3 11.9h14M5.5 15.6h9"],
  right: ["M3 4.5h14M8 8.2h9M3 11.9h14M8 15.6h9"],
  justify: ["M3 4.5h14M3 8.2h14M3 11.9h14M3 15.6h14"],
  top: ["M3 3h14M10 17V7M6.5 10L10 6.5l3.5 3.5"],
  middle: ["M3 10h14M10 2v5M7.8 5.2L10 7.4l2.2-2.2M10 18v-5M7.8 14.8l2.2-2.2 2.2 2.2"],
  bottom: ["M3 17h14M10 3v10M6.5 10l3.5 3.5 3.5-3.5"],
  textBox: ["M2.5 4h15v12h-15z", "M7 7.5h6M10 7.5v5.5"],
  picture: [
    "M2.5 4h15v12h-15z",
    "M2.5 14l4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5",
    "M13.5 7.2a1 1 0 1 1-2 0 1 1 0 0 1 2 0z",
  ],
  pictures: ["M5.5 6.5h12v10h-12z", "M2.5 13.5v-10h12", "M5.5 14.5l3.5-3 3 2.5 2-1.5 3.5 3"],
  shapes: ["M3 11h7v6H3z", "M17 7a4.2 4.2 0 1 1-8.4 0 4.2 4.2 0 0 1 8.4 0z"],
  line: ["M3.5 16.5l13-13"],
  arrow: ["M3.5 16.5l13-13M9.5 3.5h7v7"],
  table: ["M2.5 4h15v12h-15z", "M2.5 8h15M2.5 12h15M7.5 4v12M12.5 4v12"],
  front: ["!M6.5 6.5h7v7h-7z", "M3 3h5v3.5M17 17h-5v-3.5M3 3v5h3.5M17 17v-5h-3.5"],
  back: ["M6.5 6.5h7v7h-7z", "!M3 3h5v3.5H6.5V8H3zM17 17h-5v-3.5h1.5V12H17z"],
  arrange: ["M3 7l7-4 7 4-7 4zM3 10.5l7 4 7-4M3 14l7 4 7-4"],
  group: [
    "M4.5 4.5h7v7h-7zM8.5 8.5h7v7h-7z",
    "!M2 2h2v2H2zM16 2h2v2h-2zM2 16h2v2H2zM16 16h2v2h-2z",
  ],
  rotate: ["M16 10a6 6 0 1 1-2-4.5M14.5 2v4h-4"],
  fill: [
    "M8.5 3.5l6.5 6.5-6 6-6-6 6.8-6.8",
    "!M16.6 11.5c1 1.6 1.6 2.4 1.6 3.3a1.6 1.6 0 0 1-3.2 0c0-.9.6-1.7 1.6-3.3z",
  ],
  outline: ["M3 13.5L13 3.5l3 3-10 10H3z", "M11 5.5l3 3"],
  shadow: ["M3.5 3.5h10v10h-10z", "M7 16.5h9.5V7"],
  undo: ["M7 4L3.5 7.5 7 11M4 7.5h7.5a4.5 4.5 0 0 1 0 9H8"],
  redo: ["M13 4l3.5 3.5L13 11M16 7.5H8.5a4.5 4.5 0 0 0 0 9H12"],
  play: ["M3 3.5h14v9H3zM10 12.5v4M6.5 16.8h7", "!M8.5 5.6l4 2.4-4 2.4z"],
  playHere: ["M3 3.5h14v9H3zM10 12.5v4M6.5 16.8h7", "M9 5.8L11.8 8 9 10.2M6.5 8h5"],
  notes: ["M3 3.5h14v13H3zM3 11.5h14M5.5 14h7"],
  hide: ["M2.5 4h15v12h-15zM4 17.5L16 2.5"],
  eye: [
    "M2 10c2.2-3.6 5-5.2 8-5.2s5.8 1.6 8 5.2c-2.2 3.6-5 5.2-8 5.2S4.2 13.6 2 10z",
    "M12.3 10a2.3 2.3 0 1 1-4.6 0 2.3 2.3 0 0 1 4.6 0z",
  ],
  eyeOff: [
    "M2 10c2.2-3.6 5-5.2 8-5.2s5.8 1.6 8 5.2c-2.2 3.6-5 5.2-8 5.2S4.2 13.6 2 10z",
    "M4 16.5L16 3.5",
  ],
  before: ["M12.5 4L6.5 10l6 6"],
  after: ["M7.5 4l6 6-6 6"],
  minus: ["M4 10h12"],
  plus: ["M4 10h12M10 4v12"],
  fit: ["M7 3H3v4M13 3h4v4M7 17H3v-4M13 17h4v-4"],
  open: ["M2.5 16V4.5h5l1.5 2h6.5V9M2.5 16l2.5-7h13l-2.5 7z"],
  save: ["M10 3v9M6.5 8.5L10 12l3.5-3.5M3.5 13v4h13v-4"],
  background: ["M2.5 4h15v12h-15z", "!M2.5 12.5c3-2.5 5-2.5 7.5-.5s5 1.5 7.5-.5V16h-15z"],
  design: [
    "M10 2.8a7.2 7.2 0 1 0 0 14.4c1.7 0 1.9-1.2 1.4-2.1-.6-1.1.1-2.1 1.3-2.1h1.8c1.6 0 2.7-1.2 2.7-3 0-4-3.2-7.2-7.2-7.2z",
    "M6.3 9.5h.01M8.8 6.3h.01M12.7 6.8h.01",
  ],
  size: ["M2.5 5.5h15v9h-15zM6 8.5L4.5 10 6 11.5M14 8.5l1.5 1.5-1.5 1.5"],
  list: ["M3 4.5h14v3.5H3zM3 11.5h14V15H3z"],
  up: ["M10 16V4.5M5.5 9L10 4.5 14.5 9"],
  down: ["M10 4v11.5M5.5 11l4.5 4.5 4.5-4.5"],
  star: ["M10 2.8l2.2 4.7 5 .6-3.7 3.5 1 5-4.5-2.5-4.5 2.5 1-5L2.8 8.1l5-.6z"],
  clock: ["M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0z", "M10 6v4.3l2.8 1.7"],
  close: ["M5 5l10 10M15 5L5 15"],
  more: ["M5.5 8l4.5 4.5L14.5 8"],
  crop: ["M5.5 2v12.5H18M2 5.5h12.5V18"],
} as const;

export type IconName = keyof typeof drawings;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 20 20" aria-hidden="true">
      {drawings[name].map((path) =>
        path.startsWith("!") ? (
          <path key={path} d={path.slice(1)} data-filled="" />
        ) : (
          <path key={path} d={path} />
        ),
      )}
    </svg>
  );
}

export function ShapeIcon({ shape }: { shape: Shape }) {
  const size = { width: 18, height: shape === "ellipse" || shape === "star" ? 18 : 15 };
  return (
    <svg className="icon" viewBox="-1 -2 20 20" aria-hidden="true">
      <path d={outlinePath({ shape }, size)} transform={`translate(0 ${(16 - size.height) / 2})`} />
    </svg>
  );
}

/** A small picture of what a transition does. */
export function TransitionIcon({ kind }: { kind: string }) {
  const arrow = {
    none: "",
    fade: "",
    push: "M30 14H12m6-6l-6 6 6 6",
    wipe: "M10 14h18m-6-6l6 6-6 6",
    cover: "M34 14H20m5-5l-5 5 5 5",
    zoom: "M15 9l-4-4m0 4V5h4M25 19l4 4m0-4v4h-4",
  }[kind];
  return (
    <svg className="transition-icon" viewBox="0 0 40 28" aria-hidden="true">
      <rect x="1" y="1" width="38" height="26" rx="2" />
      {kind === "fade" &&
        [0, 1, 2, 3, 4, 5].map((part) => (
          <rect
            key={part}
            data-filled=""
            x={4 + part * 5.4}
            y="4"
            width="5.4"
            height="20"
            opacity={(part + 1) / 7}
          />
        ))}
      {kind === "wipe" && <rect data-filled="" x="3" y="3" width="15" height="22" opacity=".45" />}
      {kind === "cover" && (
        <rect data-filled="" x="19" y="3" width="18" height="22" opacity=".45" />
      )}
      {arrow && <path d={arrow} />}
    </svg>
  );
}
