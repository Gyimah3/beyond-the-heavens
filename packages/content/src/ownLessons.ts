import type { DatabaseSync } from "node:sqlite";
import type { OwnLesson } from "@bth/core";

/** Lessons that the teachers of this church made. */
export interface OwnLessons {
  /** The one that was changed last comes first. */
  list: () => OwnLesson[];
  save: (lesson: OwnLesson) => void;
  /** It can come back with restore. */
  remove: (id: string) => void;
  restore: (id: string) => void;
}

export function createOwnLessons(db: DatabaseSync): OwnLessons {
  const all = db.prepare(
    `SELECT id, title, pages, questions FROM lessons
     WHERE deleted_at IS NULL ORDER BY updated_at DESC, number DESC`,
  );
  const write = db.prepare(
    `INSERT INTO lessons (id, title, pages, questions, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET title = excluded.title, pages = excluded.pages,
       questions = excluded.questions, updated_at = excluded.updated_at`,
  );
  const mark = db.prepare("UPDATE lessons SET deleted_at = ? WHERE id = ?");

  return {
    list: () =>
      all.all().flatMap((row) => {
        try {
          return {
            id: `${row["id"]}`,
            title: `${row["title"]}`,
            pages: JSON.parse(`${row["pages"]}`),
            questions: JSON.parse(`${row["questions"]}`),
          };
        } catch (error) {
          // One damaged lesson must not take the others away. It stays in the file as it is.
          console.error("Could not read a lesson", error);
          return [];
        }
      }),
    save: ({ id, title, pages, questions }) => {
      const now = new Date().toISOString();
      write.run(id, title, JSON.stringify(pages), JSON.stringify(questions), now);
    },
    remove: (id) => {
      mark.run(new Date().toISOString(), id);
    },
    restore: (id) => {
      mark.run(null, id);
    },
  };
}
