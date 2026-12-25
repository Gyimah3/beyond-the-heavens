import type { DatabaseSync } from "node:sqlite";
import { fold, slideLines } from "@bth/core";
import type { Presentation, PresentationResult } from "@bth/core";

export interface Presentations {
  /** Without words it gives the ones that were changed last. */
  search: (query: string) => PresentationResult[];
  get: (id: string) => Presentation | null;
  save: (presentation: Presentation) => void;
  /** It can come back with restore. */
  remove: (id: string) => void;
  restore: (id: string) => void;
}

const MOST_RESULTS = 50;

/** A church has some hundreds of these, so reading them all is quick enough. */
export function createPresentations(db: DatabaseSync): Presentations {
  const all = db.prepare(
    `SELECT id, title, theme, slides, details FROM presentations
     WHERE deleted_at IS NULL ORDER BY updated_at DESC, number DESC`,
  );
  const one = db.prepare(
    "SELECT id, title, theme, slides, details FROM presentations WHERE id = ? AND deleted_at IS NULL",
  );
  const write = db.prepare(
    `INSERT INTO presentations (id, title, theme, slides, details, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET title = excluded.title, theme = excluded.theme,
       slides = excluded.slides, details = excluded.details, updated_at = excluded.updated_at`,
  );
  const mark = db.prepare("UPDATE presentations SET deleted_at = ? WHERE id = ?");

  return {
    search: (query) => {
      const typed = fold(query).trim().split(/\s+/).filter(Boolean);
      const hasAll = (text: string) => typed.every((word) => fold(text).includes(word));
      const found = all.all().flatMap((row) => {
        const { id, title, slides } = toPresentation(row);
        const lines = slides.flatMap(slideLines);
        if (!hasAll([title, ...lines].join(" "))) return [];
        const line = lines.find(hasAll) ?? lines.find((text) => text !== title) ?? "";
        return { inTitle: hasAll(title), result: { id, title, count: slides.length, line } };
      });
      return found
        .toSorted((a, b) => Number(b.inTitle) - Number(a.inTitle))
        .slice(0, MOST_RESULTS)
        .map(({ result }) => result);
    },
    get: (id) => {
      const row = one.get(id);
      return row ? toPresentation(row) : null;
    },
    save: ({ id, title, theme, slides, ...details }) => {
      const now = new Date().toISOString();
      write.run(id, title, theme ?? null, JSON.stringify(slides), JSON.stringify(details), now);
    },
    remove: (id) => {
      mark.run(new Date().toISOString(), id);
    },
    restore: (id) => {
      mark.run(null, id);
    },
  };
}

function toPresentation(row: Record<string, unknown>): Presentation {
  const theme = row["theme"];
  return {
    id: `${row["id"]}`,
    title: `${row["title"]}`,
    slides: JSON.parse(`${row["slides"]}`),
    ...JSON.parse(`${row["details"]}`),
    ...(typeof theme === "string" && { theme }),
  };
}
