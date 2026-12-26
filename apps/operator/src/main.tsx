import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { OperatorBridge } from "@bth/protocol";
import { loadFont } from "@bth/ui";
import { App } from "./App";
import "./style.css";
import "./lessons.css";

const bridge = (window as unknown as { bth: OperatorBridge }).bth;

const [live, wasInterrupted] = await Promise.all([bridge.getState(), bridge.wasInterrupted()]);
const [
  savedDraft,
  savedProjector,
  savedScreens,
  storageProblem,
  savedSettings,
  profiles,
  themes,
  pictures,
  bibles,
] = await Promise.all([
  bridge.getDraft(),
  bridge.getProjector(),
  bridge.getScreens(),
  bridge.getStorageProblem(),
  bridge.getSongSettings(),
  bridge.getProfiles(),
  bridge.getThemes(),
  bridge.getPictures(),
  bridge.getBibles(),
]);

const savedService = savedSettings.service && (await bridge.getService(savedSettings.service));

await loadFont();
createRoot(document.querySelector("#root")!).render(
  <StrictMode>
    <App
      bridge={bridge}
      savedDraft={savedDraft}
      savedProjector={savedProjector}
      savedScreens={savedScreens}
      savedSettings={savedSettings}
      profiles={profiles}
      bibles={bibles}
      savedService={savedService || null}
      savedThemes={themes}
      savedPictures={pictures}
      savedStorageProblem={storageProblem}
      opensInService={wasInterrupted || live.deck !== null}
    />
  </StrictMode>,
);
