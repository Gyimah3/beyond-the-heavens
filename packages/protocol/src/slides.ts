import {
  anchors,
  DEEPEST_LEVEL,
  fits,
  lineEnds,
  shapes,
  slideLayouts,
  textAlignments,
  themeColors,
  transitions,
} from "@bth/core";
import type {
  Design,
  Page,
  Palette,
  Paragraph,
  PathStep,
  Presentation,
  PresentationSlide,
  SlideObject,
} from "@bth/core";
import { z } from "zod";
import { colorSchema, fontSchema, lookSchema, pictureIdSchema } from "./look";

/** Far more than anyone needs, and few enough that a page always opens. */
const MOST_OBJECTS = 400;
const MOST_PARAGRAPHS = 1000;
const MOST_STEPS_IN_PATH = 4000;

const id = z.string().min(1).max(100);
/** Things may lie outside the slide, but not without end. */
const place = z.number().min(-20_000).max(20_000);
const length = z.number().min(0).max(20_000);
const angle = z.number().min(-360).max(360);
const percent = z.number().min(0).max(100);
const part = z.number().min(0).max(1);
const flag = z.literal(true);
const slideColor = z.union([
  colorSchema,
  z.string().regex(new RegExp(`^(${themeColors.join("|")})(:-?\\d{1,2})?$`)),
]);

const sizeSchema = z.strictObject({
  width: z.number().min(100).max(5000),
  height: z.number().min(100).max(5000),
});
const frameSchema = z.strictObject({ x: place, y: place, width: length, height: length });
const pointSchema = z.strictObject({ x: percent, y: percent });
const cropSchema = z.strictObject({ left: part, top: part, right: part, bottom: part });
const insetSchema = z.tuple([length, length, length, length]);
const pathPlace = z.number().min(-20).max(20);
const p = pathPlace;
const pathSchema: z.ZodType<PathStep[]> = z
  .array(
    z.union([
      z.tuple([z.literal("M"), p, p]),
      z.tuple([z.literal("L"), p, p]),
      z.tuple([z.literal("C"), p, p, p, p, p, p]),
      z.tuple([z.literal("Z")]),
    ]),
  )
  .min(1)
  .max(MOST_STEPS_IN_PATH);

const letterSize = z.number().min(1).max(1000);
const spacing = z.number().min(0.1).max(10);
const shared = <Color extends z.ZodType<string>>(color: Color) => ({
  fill: z.strictObject({
    color,
    to: color.exactOptional(),
    angle: angle.exactOptional(),
    opacity: percent.exactOptional(),
  }),
  stroke: z.strictObject({
    color,
    width: z.number().min(0).max(200),
    dash: z.enum(["dash", "dot"]).exactOptional(),
  }),
});
const outline = {
  shape: z.enum(shapes),
  path: pathSchema.exactOptional(),
  round: z.number().min(0).max(0.5).exactOptional(),
};
const flip = z.enum(["x", "y", "both"]);
const pictureFit = z.enum(["cover", "contain", "stretch"]);

const { fill, stroke } = shared(slideColor);

const paragraphSchema: z.ZodType<Paragraph> = z.strictObject({
  align: z.enum(textAlignments).exactOptional(),
  list: z.enum(["none", "bullet", "number"]).exactOptional(),
  level: z.int().min(0).max(DEEPEST_LEVEL).exactOptional(),
  spacing: spacing.exactOptional(),
  before: length.exactOptional(),
  runs: z
    .array(
      z.strictObject({
        text: z.string().max(20_000),
        bold: z.boolean().exactOptional(),
        italic: z.boolean().exactOptional(),
        underline: z.boolean().exactOptional(),
        strike: z.boolean().exactOptional(),
        color: slideColor.exactOptional(),
        size: letterSize.exactOptional(),
        font: fontSchema.exactOptional(),
        raised: z.enum(["up", "down"]).exactOptional(),
      }),
    )
    .min(1)
    .max(2000),
});
const wordsSchema = z.array(paragraphSchema).min(1).max(MOST_PARAGRAPHS);

const ownWords = {
  anchor: z.enum([...anchors, "look"]).exactOptional(),
};
const objectBase = {
  id,
  frame: frameSchema.exactOptional(),
  rotation: angle.exactOptional(),
  group: id.exactOptional(),
  hidden: flag.exactOptional(),
  name: z.string().max(300).exactOptional(),
  slot: z.string().max(40).exactOptional(),
  prompt: z.string().max(300).exactOptional(),
};
const column = z.number().positive().max(20_000);

export const slideObjectSchema: z.ZodType<SlideObject> = z.discriminatedUnion("kind", [
  z.strictObject({
    ...objectBase,
    ...outline,
    ...ownWords,
    kind: z.literal("box"),
    flip: flip.exactOptional(),
    fill: fill.exactOptional(),
    stroke: stroke.exactOptional(),
    shadow: flag.exactOptional(),
    words: wordsSchema.or(z.tuple([])),
    align: z.enum([...textAlignments, "look", "start"]).exactOptional(),
    size: letterSize.exactOptional(),
    fit: z.enum(fits).exactOptional(),
    inset: insetSchema.exactOptional(),
  }),
  z.strictObject({
    ...objectBase,
    ...outline,
    shape: outline.shape.exactOptional(),
    kind: z.literal("picture"),
    picture: pictureIdSchema.exactOptional(),
    about: z.string().max(1000).exactOptional(),
    fit: pictureFit,
    focus: pointSchema.exactOptional(),
    crop: cropSchema.exactOptional(),
    stroke: stroke.exactOptional(),
    shadow: flag.exactOptional(),
    opacity: percent.exactOptional(),
  }),
  z.strictObject({
    ...objectBase,
    kind: z.literal("line"),
    rising: flag.exactOptional(),
    stroke,
    start: z.enum(lineEnds).exactOptional(),
    end: z.enum(lineEnds).exactOptional(),
  }),
  z.strictObject({
    ...objectBase,
    kind: z.literal("table"),
    columns: z.array(column).min(1).max(50),
    heights: z.array(column).max(200).exactOptional(),
    rows: z
      .array(
        z
          .array(
            z
              .strictObject({
                words: wordsSchema,
                fill: fill.exactOptional(),
                across: z.int().min(1).max(50).exactOptional(),
                down: z.int().min(1).max(200).exactOptional(),
                anchor: z.enum(anchors).exactOptional(),
              })
              .nullable(),
          )
          .max(50),
      )
      .min(1)
      .max(200),
    header: flag.exactOptional(),
    bands: flag.exactOptional(),
  }),
]);
export const slideObjectsSchema = z.array(slideObjectSchema).max(MOST_OBJECTS);

const transitionSchema = z.strictObject({
  kind: z.enum(transitions),
  time: z.number().min(0.1).max(10),
});

export const presentationSlideSchema: z.ZodType<PresentationSlide> = z.strictObject({
  id,
  layout: z.enum(slideLayouts),
  objects: slideObjectsSchema,
  notes: z.string().max(50_000),
  hidden: flag.exactOptional(),
  background: z
    .strictObject({
      color: slideColor,
      glow: slideColor.exactOptional(),
      picture: pictureIdSchema.exactOptional(),
      dim: z.number().min(0).max(90).exactOptional(),
    })
    .exactOptional(),
  decor: z.string().max(100).exactOptional(),
  transition: transitionSchema.exactOptional(),
  builds: z
    .array(
      z.strictObject({
        object: id,
        effect: z.enum(["appear", "fade"]),
        together: flag.exactOptional(),
        byPoint: flag.exactOptional(),
      }),
    )
    .max(MOST_OBJECTS)
    .exactOptional(),
});

const slotChangeSchema = z.strictObject({
  frame: frameSchema.exactOptional(),
  size: letterSize.exactOptional(),
  align: z.enum(textAlignments).exactOptional(),
  anchor: z.enum(anchors).exactOptional(),
  color: slideColor.exactOptional(),
});

export const designSchema: z.ZodType<Design> = z.strictObject({
  id,
  name: z.string().max(300),
  size: sizeSchema.exactOptional(),
  look: lookSchema,
  colors: z.strictObject(
    Object.fromEntries(themeColors.map((name) => [name, colorSchema])),
  ) as unknown as z.ZodType<Palette>,
  fonts: z.strictObject({ heading: fontSchema, body: fontSchema }),
  heading: z
    .strictObject({
      color: slideColor.exactOptional(),
      bold: z.boolean().exactOptional(),
      capitals: z.boolean().exactOptional(),
    })
    .exactOptional(),
  decor: z.record(z.string().max(100), slideObjectsSchema).exactOptional(),
  slots: z
    .partialRecord(z.enum(slideLayouts), z.record(z.string().max(40), slotChangeSchema))
    .exactOptional(),
});

export const presentationSchema: z.ZodType<Presentation> = z.strictObject({
  id: z.string().min(1).max(90),
  title: z.string().max(500),
  slides: z.array(presentationSlideSchema).max(500),
  theme: z.string().max(100).exactOptional(),
  size: sizeSchema.exactOptional(),
  design: designSchema.exactOptional(),
});

const drawn = shared(colorSchema);
const drawnText = z.strictObject({
  paragraphs: z
    .array(
      z.strictObject({
        runs: z
          .array(
            z.strictObject({
              text: z.string().max(20_000),
              font: fontSchema,
              size: letterSize,
              color: colorSchema,
              weight: z.number().min(100).max(900),
              italic: flag.exactOptional(),
              underline: flag.exactOptional(),
              strike: flag.exactOptional(),
              capitals: flag.exactOptional(),
              raised: z.enum(["up", "down"]).exactOptional(),
            }),
          )
          .min(1)
          .max(2000),
        align: z.enum(textAlignments),
        marker: z.string().max(10).exactOptional(),
        level: z.int().min(0).max(DEEPEST_LEVEL),
        spacing,
        before: length,
        step: z.int().min(0).exactOptional(),
      }),
    )
    .max(MOST_PARAGRAPHS),
  anchor: z.enum(anchors),
  inset: insetSchema,
  fit: z.enum(fits),
  after: part.exactOptional(),
  shadow: flag.exactOptional(),
  shadowColor: colorSchema.exactOptional(),
  outline: colorSchema.exactOptional(),
  // There is no prompt here on purpose: what only the operator may see is refused.
});
const drawnBase = {
  id: z.string().max(150),
  frame: frameSchema,
  rotation: angle,
  step: z.int().min(0).exactOptional(),
  effect: z.enum(["appear", "fade"]).exactOptional(),
};

/** What reaches the output. */
export const pageSchema: z.ZodType<Page> = z.strictObject({
  width: z.number().min(100).max(5000),
  height: z.number().min(100).max(5000),
  steps: z.int().min(0).max(10_000),
  transition: transitionSchema.exactOptional(),
  objects: z
    .array(
      z.discriminatedUnion("kind", [
        z.strictObject({
          ...drawnBase,
          ...outline,
          kind: z.literal("box"),
          flip: flip.exactOptional(),
          fill: drawn.fill.exactOptional(),
          stroke: drawn.stroke.exactOptional(),
          shadow: flag.exactOptional(),
          text: drawnText.exactOptional(),
        }),
        z.strictObject({
          ...drawnBase,
          ...outline,
          shape: outline.shape.exactOptional(),
          kind: z.literal("picture"),
          picture: pictureIdSchema,
          about: z.string().max(1000).exactOptional(),
          fit: pictureFit,
          focus: pointSchema.exactOptional(),
          crop: cropSchema.exactOptional(),
          stroke: drawn.stroke.exactOptional(),
          shadow: flag.exactOptional(),
          opacity: percent.exactOptional(),
        }),
        z.strictObject({
          ...drawnBase,
          kind: z.literal("line"),
          rising: flag.exactOptional(),
          stroke: drawn.stroke,
          start: z.enum(lineEnds).exactOptional(),
          end: z.enum(lineEnds).exactOptional(),
        }),
        z.strictObject({
          ...drawnBase,
          kind: z.literal("table"),
          columns: z.array(column).min(1).max(50),
          heights: z.array(column).max(200).exactOptional(),
          line: colorSchema,
          rows: z
            .array(
              z
                .array(
                  z
                    .strictObject({
                      text: drawnText,
                      fill: drawn.fill.exactOptional(),
                      across: z.int().min(1).max(50).exactOptional(),
                      down: z.int().min(1).max(200).exactOptional(),
                    })
                    .nullable(),
                )
                .max(50),
            )
            .min(1)
            .max(200),
        }),
      ]),
    )
    .max(MOST_OBJECTS * 2),
});

/** What someone copied in the slide editor. It comes back from the clipboard, so it is checked. */
export const slideClipSchema = z.union([
  z.strictObject({ words: wordsSchema }),
  z.strictObject({ objects: slideObjectsSchema, slide: id }),
  z.strictObject({ slides: z.array(presentationSlideSchema).min(1).max(500), size: sizeSchema }),
]);
export type SlideClip = z.infer<typeof slideClipSchema>;
