import { channels } from "@bth/protocol/channels";
import type { OperatorBridge } from "@bth/protocol";
import { contextBridge, ipcRenderer } from "electron";
import { listen } from "./bridge";

const bridge: OperatorBridge = {
  version: 1,
  send: (command) => ipcRenderer.invoke(channels.command, command),
  getState: () => ipcRenderer.invoke(channels.getState),
  onState: (listener) => listen(channels.state, listener),
  getProjector: () => ipcRenderer.invoke(channels.getProjector),
  onProjector: (listener) => listen(channels.projector, listener),
  chooseProjector: (choice) => ipcRenderer.invoke(channels.chooseProjector, choice),
  getDraft: () => ipcRenderer.invoke(channels.getDraft),
  saveDraft: (text) => ipcRenderer.invoke(channels.saveDraft, text),
  getStorageProblem: () => ipcRenderer.invoke(channels.getStorageProblem),
  onStorageProblem: (listener) => listen(channels.storageProblem, listener),
};

contextBridge.exposeInMainWorld("bth", bridge);
