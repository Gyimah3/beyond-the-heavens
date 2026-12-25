import type { SongNumber } from "@bth/core";

export const songNumbers = (numbers: SongNumber[]): string =>
  numbers.map(({ hymnal, number }) => `${hymnal} ${number}`).join(", ");
