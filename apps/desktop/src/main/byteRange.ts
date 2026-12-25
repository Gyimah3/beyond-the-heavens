/** Which part of a file a video player asks for. Null means all of it. */
export function byteRange(
  header: string | null,
  size: number,
): { start: number; end: number } | "outside" | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (match[1] === "" && match[2] === "")) return null;
  const isTail = match[1] === "";
  const start = isTail ? Math.max(size - Number(match[2]), 0) : Number(match[1]);
  const end = isTail || match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  return start > end ? "outside" : { start, end };
}
