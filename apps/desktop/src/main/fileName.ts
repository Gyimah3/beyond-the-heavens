/** A name that every computer accepts. */
export function cleanFileName(title: string): string {
  const clean = title
    .normalize("NFC")
    // eslint-disable-next-line no-control-regex -- not allowed in Windows file names
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 80)
    .replace(/^[. ]+|[. ]+$/g, "");
  const reserved = /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean);
  return clean === "" || reserved ? `Copy ${clean}`.trim() : clean;
}
