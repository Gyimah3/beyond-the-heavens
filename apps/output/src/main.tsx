import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { OutputBridge, OutputView } from "@bth/protocol";
import { loadFont, OutputScreen, useLiveState } from "@bth/ui";
import "./style.css";

const bridge = (window as unknown as { bth: OutputBridge }).bth;

/** What this window shows. Null until the main process has told it. */
function useView(): OutputView | null {
  const [view, setView] = useState<OutputView | null>(null);
  useEffect(() => {
    let isNewer = false;
    const stop = bridge.onView((next) => {
      isNewer = true;
      setView(next);
    });
    void bridge.getView().then((first) => {
      if (!isNewer) setView(first);
    });
    return stop;
  }, []);
  return view;
}

function Output() {
  const live = useLiveState(bridge);
  const shown = useView();
  const loaded = live !== null && shown !== null;
  useEffect(() => {
    if (loaded) void bridge.ready();
  }, [loaded]);
  if (!live || !shown) return null;
  return <OutputScreen live={live} {...shown} />;
}

await loadFont();
createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <Output />
  </StrictMode>,
);
