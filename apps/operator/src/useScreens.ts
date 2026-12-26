import { useEffect, useRef, useState } from "react";
import { FRONT } from "@bth/core";
import type { ScreenMessage } from "@bth/core";
import type { MoreScreen, OperatorBridge, ScreensStatus } from "@bth/protocol";

export interface ScreenDesk {
  status: ScreensStatus;
  /** A message that is being written. Nobody sees it yet. */
  draft: string;
  setDraft: (text: string) => void;
  /** The screens that shall not get the message. A new screen gets it. */
  without: string[];
  setWithout: (ids: string[]) => void;
  change: (screens: (before: MoreScreen[]) => MoreScreen[]) => void;
  refresh: (id: string) => void;
  say: (message: ScreenMessage | null) => void;
  showNames: () => void;
}

/** The screens besides the projector, and the short message on all of them. */
export function useScreens(
  bridge: OperatorBridge,
  saved: ScreensStatus,
  onProblem: () => void,
): ScreenDesk {
  const [status, setStatus] = useState(saved);
  const [draft, setDraft] = useState(saved.message?.text ?? "");
  const [without, setWithout] = useState<string[]>(() => {
    const { message } = saved;
    const ids = [FRONT, ...saved.screens.map(({ id }) => id)];
    return message ? ids.filter((id) => !message.on.includes(id)) : [];
  });
  /** The screens as they were asked for last, so that quick changes do not undo each other. */
  const wanted = useRef<MoreScreen[]>(saved.screens);
  const waiting = useRef(0);

  useEffect(
    () =>
      bridge.onScreens((next) => {
        setStatus(next);
        if (waiting.current === 0) wanted.current = next.screens;
      }),
    [bridge],
  );

  return {
    status,
    draft,
    setDraft,
    without,
    setWithout,
    change: (screens) => {
      wanted.current = screens(wanted.current).map(onlySaved);
      waiting.current += 1;
      bridge
        .setScreens(wanted.current)
        .catch(onProblem)
        .then(() => bridge.getScreens())
        .then((now) => {
          waiting.current -= 1;
          if (waiting.current > 0) return;
          setStatus(now);
          wanted.current = now.screens;
        }, onProblem);
    },
    refresh: (id) => void bridge.refreshScreen(id).catch(onProblem),
    say: (message) => void bridge.showMessage(message).catch(onProblem),
    showNames: () => void bridge.showNames().catch(onProblem),
  };
}

const onlySaved = ({
  id,
  name,
  shows,
  theme,
  slides,
  seconds,
  choice,
}: MoreScreen): MoreScreen => ({
  id,
  name,
  shows,
  ...(theme !== undefined && { theme }),
  ...(slides !== undefined && { slides }),
  seconds,
  choice,
});
