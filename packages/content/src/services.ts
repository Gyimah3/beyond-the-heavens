import type { DatabaseSync } from "node:sqlite";
import type { Service, ServiceItem, ServiceSummary } from "@bth/core";

export interface Services {
  /** The one that was changed last comes first. */
  list: () => ServiceSummary[];
  get: (id: string) => Service | null;
  save: (service: Service) => void;
  /** It can come back with restore. */
  remove: (id: string) => void;
  restore: (id: string) => void;
}

export function createServices(db: DatabaseSync): Services {
  const all = db.prepare(
    `SELECT id, name, items, updated_at FROM services
     WHERE deleted_at IS NULL ORDER BY updated_at DESC, number DESC`,
  );
  const one = db.prepare(
    "SELECT id, name, items FROM services WHERE id = ? AND deleted_at IS NULL",
  );
  const write = db.prepare(
    `INSERT INTO services (id, name, items, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, items = excluded.items,
       updated_at = excluded.updated_at`,
  );
  const mark = db.prepare("UPDATE services SET deleted_at = ? WHERE id = ?");

  return {
    list: () =>
      all.all().map((row) => {
        const items: ServiceItem[] = JSON.parse(`${row["items"]}`);
        const shown = items.flatMap(({ content }) => content ?? []);
        return {
          id: `${row["id"]}`,
          name: `${row["name"]}`,
          parts: items.length,
          filled: shown.length,
          first: (shown.find(({ kind }) => kind === "song") ?? shown[0])?.title ?? "",
          changedAt: `${row["updated_at"]}`,
        };
      }),
    get: (id) => {
      const row = one.get(id);
      if (!row) return null;
      return { id, name: `${row["name"]}`, items: JSON.parse(`${row["items"]}`) };
    },
    save: ({ id, name, items }) => {
      write.run(id, name, JSON.stringify(items), new Date().toISOString());
    },
    remove: (id) => {
      mark.run(new Date().toISOString(), id);
    },
    restore: (id) => {
      mark.run(null, id);
    },
  };
}
