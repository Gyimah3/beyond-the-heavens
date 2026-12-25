/** Kept apart from the schemas, so preload scripts do not carry Zod. */
export const channels = {
  command: "live:command",
  getState: "live:get",
  state: "live:state",
  outputReady: "output:ready",
  getProjector: "projector:get",
  projector: "projector:state",
  chooseProjector: "projector:choose",
  getDraft: "draft:get",
  saveDraft: "draft:save",
  getStorageProblem: "storage:get-problem",
  storageProblem: "storage:problem",
} as const;
