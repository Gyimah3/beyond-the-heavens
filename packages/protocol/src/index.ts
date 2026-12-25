import type { LiveCommand, LiveState } from "@bth/core";
import { z } from "zod";

const slideSchema = z.object({
  id: z.string().max(100),
  text: z.string().max(20_000),
  background: z.string().regex(/^#[0-9a-f]{6}$/i),
});

const deckSchema = z.object({
  itemId: z.string().max(100),
  kind: z.string().max(50),
  title: z.string().max(500),
  slides: z.array(slideSchema).max(500),
});

export const liveCommandSchema: z.ZodType<LiveCommand> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("goLive"), deck: deckSchema, index: z.int() }),
  z.object({ type: z.literal("next") }),
  z.object({ type: z.literal("previous") }),
  z.object({ type: z.literal("black") }),
  z.object({ type: z.literal("clear") }),
  z.object({ type: z.literal("logo") }),
]);

export type ProjectorChoice =
  | { type: "window" }
  | { type: "display"; id: number; label: string; width: number; height: number };

export const projectorChoiceSchema: z.ZodType<ProjectorChoice> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("window") }),
  z.object({
    type: z.literal("display"),
    id: z.number(),
    label: z.string().max(500),
    width: z.number(),
    height: z.number(),
  }),
]);

export interface DisplayInfo {
  id: number;
  label: string;
  width: number;
  height: number;
  hasOperator: boolean;
}

export interface ProjectorStatus {
  displays: DisplayInfo[];
  choice: ProjectorChoice | null;
  output: "on" | "off" | "disconnected";
}

/** Raise `version` and keep old methods when this changes, so mixed versions can still talk. */
export interface OutputBridge {
  version: 1;
  getState: () => Promise<LiveState>;
  onState: (listener: (state: LiveState) => void) => () => void;
}

export interface OperatorBridge extends OutputBridge {
  send: (command: LiveCommand) => Promise<void>;
  getProjector: () => Promise<ProjectorStatus>;
  onProjector: (listener: (status: ProjectorStatus) => void) => () => void;
  chooseProjector: (choice: ProjectorChoice | null) => Promise<void>;
  getDraft: () => Promise<string>;
  saveDraft: (text: string) => Promise<void>;
  getStorageProblem: () => Promise<"damaged" | "newer" | null>;
}

export const channels = {
  command: "live:command",
  getState: "live:get",
  state: "live:state",
  getProjector: "projector:get",
  projector: "projector:state",
  chooseProjector: "projector:choose",
  getDraft: "draft:get",
  saveDraft: "draft:save",
  storageProblem: "storage:problem",
} as const;
