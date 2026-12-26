import { channels } from "@bth/protocol/channels";
import type { OutputBridge } from "@bth/protocol";
import { contextBridge, ipcRenderer } from "electron";
import { listen } from "./bridge";

const bridge: OutputBridge = {
  version: 1,
  getState: () => ipcRenderer.invoke(channels.getState),
  onState: (listener) => listen(channels.state, listener),
  getView: () => ipcRenderer.invoke(channels.getView),
  onView: (listener) => listen(channels.view, listener),
  ready: () => ipcRenderer.invoke(channels.outputReady),
};

contextBridge.exposeInMainWorld("bth", bridge);
