import { alignments, places } from "@bth/core";
import type { Look } from "@bth/core";
import { z } from "zod";

export const colorSchema = z.string().regex(/^#[0-9a-f]{6}$/i);
export const pictureIdSchema = z
  .string()
  .regex(
    /^((scene|starter):[a-z]{1,30}|lesson:[a-z0-9-]{1,60}|[0-9a-f]{64}\.(webp|gif|mp4|webm))$/,
  );
/** Used inside a style. Real font names have none of these characters. */
export const fontSchema = z.string().regex(/^[^"'\\;{}<>\n]{1,200}$/);

export const lookSchema = z.object({
  background: colorSchema,
  glow: colorSchema.exactOptional(),
  picture: pictureIdSchema.exactOptional(),
  dim: z.number().min(0).max(90),
  color: colorSchema,
  font: fontSchema,
  size: z.number().min(40).max(160),
  bold: z.boolean(),
  capitals: z.boolean(),
  align: z.enum(alignments),
  place: z.enum(places),
  shadow: z.boolean(),
  outline: z.boolean(),
  drift: z.boolean(),
  fade: z.boolean(),
}) satisfies z.ZodType<Look>;
