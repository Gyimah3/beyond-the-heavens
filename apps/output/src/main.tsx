import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { currentSlide } from "@bth/core";
import type { OutputBridge } from "@bth/protocol";
import { Screen, useLiveState } from "@bth/ui";
import "./style.css";

const bridge = (window as unknown as { bth: OutputBridge }).bth;

function Output() {
  const state = useLiveState(bridge);
  const loaded = state !== null;
  useEffect(() => {
    if (loaded) void bridge.ready();
  }, [loaded]);
  if (!state) return null;
  return <Screen slide={currentSlide(state)} cover={state.cover} textHidden={state.textHidden} />;
}

createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <Output />
  </StrictMode>,
);
