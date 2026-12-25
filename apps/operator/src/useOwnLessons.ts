import { useEffect, useRef, useState } from "react";
import type { OwnLesson } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { useSaving } from "./useSaving";

export type OurLessons = ReturnType<typeof useOwnLessons>;

/** The lessons that this church made. Every change is saved at once. */
export function useOwnLessons(
  bridge: OperatorBridge,
  onNotSaved: () => void,
  onNotOpened: () => void,
) {
  const [lessons, setLessons] = useState<OwnLesson[]>([]);
  // Two changes may come before the screen is drawn again. Neither may be lost.
  const latest = useRef(lessons);
  /** New from a template and not touched yet. Nobody asked to keep these. */
  const untouched = useRef(new Set<string>());
  const saving = useSaving(bridge.saveOwnLesson, onNotSaved);
  const failed = useRef(onNotOpened);

  const show = (next: OwnLesson[]) => {
    latest.current = next;
    setLessons(next);
  };
  useEffect(() => {
    bridge.getOwnLessons().then(
      (saved) => {
        const isNew = ({ id }: OwnLesson) => !latest.current.some((one) => one.id === id);
        latest.current = [...latest.current, ...saved.filter(isNew)];
        setLessons(latest.current);
      },
      () => failed.current(),
    );
  }, [bridge]);

  const without = (id: string) => latest.current.filter((one) => one.id !== id);
  return {
    lessons,
    isSaved: saving.isSaved,
    /** A copy is kept at once. One from a template only when something is written in it. */
    add: (lesson: OwnLesson, isUntouched: boolean) => {
      show([lesson, ...latest.current]);
      if (isUntouched) untouched.current.add(lesson.id);
      else saving.keep(lesson);
    },
    change: (id: string, how: (lesson: OwnLesson) => OwnLesson) => {
      const lesson = latest.current.find((one) => one.id === id);
      if (!lesson) return;
      const next = how(lesson);
      untouched.current.delete(id);
      show([next, ...without(id)]);
      saving.keep(next);
    },
    leave: (id: string) => {
      if (untouched.current.delete(id)) show(without(id));
    },
    remove: async (id: string) => {
      await bridge.deleteOwnLesson(id);
      show(without(id));
    },
    restore: async (lesson: OwnLesson) => {
      await bridge.restoreOwnLesson(lesson.id);
      show([lesson, ...without(lesson.id)]);
    },
  };
}
