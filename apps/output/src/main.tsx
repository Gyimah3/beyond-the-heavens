import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { currentSlide } from "@bth/core";
import type { OutputBridge } from "@bth/protocol";
import { loadFont, Screen, useLiveState } from "@bth/ui";
import "./style.css";

const bridge = (window as unknown as { bth: OutputBridge }).bth;

function Output() {
  const state = useLiveState(bridge);
  const loaded = state !== null;
  useEffect(() => {
    if (loaded) void bridge.ready();
  }, [loaded]);
  if (!state) return null;
  const { step, cover, textHidden, logo, playing } = state;
  return (
    <Screen
      slide={currentSlide(state)}
      deck={state.deck?.slides}
      {...{ step, cover, textHidden, logo, playing }}
      loud
    />
  );
}

await loadFont();
createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <Output />
  </StrictMode>,
);
