import { ipcMain } from "electron";
import type { BrowserWindow, IpcMainInvokeEvent } from "electron";
import type { LiveCommand, LiveState } from "@bth/core";
import { channels, liveCommandSchema, projectorChoiceSchema } from "@bth/protocol";
import type { StorageProblem } from "@bth/protocol";
import { z } from "zod";
import type { Output } from "./output";

interface IpcOptions {
  operator: () => BrowserWindow | null;
  output: Output;
  getState: () => LiveState;
  send: (command: LiveCommand) => void;
  getDraft: () => string;
  saveDraft: (text: string) => void;
  getStorageProblem: () => StorageProblem | null;
}

const draftSchema = z.string().max(1_000_000);

/** The only way into the main process from a page. Every handler checks who asks, and for what. */
export function handleMessages(options: IpcOptions): void {
  const { output } = options;
  const isFrom = (event: IpcMainInvokeEvent, window: BrowserWindow | null) =>
    window !== null &&
    event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame;

  const handle = (
    channel: string,
    windows: () => (BrowserWindow | null)[],
    run: (value: unknown) => unknown,
  ) => {
    ipcMain.handle(channel, (event, value: unknown) => {
      if (!windows().some((window) => isFrom(event, window))) throw new Error("Not allowed");
      return run(value);
    });
  };
  const operatorOnly = () => [options.operator()];

  handle(channels.getState, () => [options.operator(), output.window], options.getState);
  handle(
    channels.outputReady,
    () => [output.window],
    () => output.show(),
  );
  handle(channels.command, operatorOnly, (value) => options.send(liveCommandSchema.parse(value)));
  handle(channels.getProjector, operatorOnly, () => output.status);
  handle(channels.chooseProjector, operatorOnly, (value) =>
    output.choose(projectorChoiceSchema.nullable().parse(value)),
  );
  handle(channels.getDraft, operatorOnly, options.getDraft);
  handle(channels.saveDraft, operatorOnly, (value) => options.saveDraft(draftSchema.parse(value)));
  handle(channels.getStorageProblem, operatorOnly, options.getStorageProblem);
}
