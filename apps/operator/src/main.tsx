import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { OperatorBridge } from "@bth/protocol";
import { App } from "./App";
import "./style.css";

const bridge = (window as unknown as { bth: OperatorBridge }).bth;

const [savedDraft, savedProjector, storageProblem] = await Promise.all([
  bridge.getDraft(),
  bridge.getProjector(),
  bridge.getStorageProblem(),
]);

createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <App
      bridge={bridge}
      savedDraft={savedDraft}
      savedProjector={savedProjector}
      savedStorageProblem={storageProblem}
    />
  </StrictMode>,
);
