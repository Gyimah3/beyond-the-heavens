import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname } from "node:path";
import { Readable } from "node:stream";
import { protocol } from "electron";
import type { Looks } from "@bth/content";
import { byteRange } from "./byteRange";

const SCHEME = "bth-picture";

const types: Record<string, string> = {
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

/** Call before the app is ready. */
export function allowPictureAddresses(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, stream: true } },
  ]);
}

/** Pages ask for bth-picture://own/<id>. Nothing else on the computer can be read this way. */
export function servePictures(looks: Looks): void {
  protocol.handle(SCHEME, async ({ url, headers }) => {
    const file = looks.pictureFile(new URL(url).pathname.slice(1));
    if (!file) return new Response(null, { status: 404 });
    const { size } = await stat(file);
    const range = byteRange(headers.get("range"), size);
    if (range === "outside") return new Response(null, { status: 416 });
    const { start, end } = range ?? { start: 0, end: size - 1 };
    const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
    return new Response(body, {
      status: range ? 206 : 200,
      headers: {
        "content-type": types[extname(file)]!,
        "content-length": `${end - start + 1}`,
        "accept-ranges": "bytes",
        ...(range && { "content-range": `bytes ${start}-${end}/${size}` }),
        // The id is made from the content, so it never changes.
        "cache-control": "max-age=31536000, immutable",
        "x-content-type-options": "nosniff",
      },
    });
  });
}
