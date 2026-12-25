import { useEffect, useState } from "react";
import type { LiveState } from "@bth/core";
import type { LiveBridge } from "@bth/protocol";

/** Follows the main process. Null until the first state arrives. */
export function useLiveState(bridge: LiveBridge): LiveState | null {
  const [state, setState] = useState<LiveState | null>(null);
  useEffect(() => {
    const accept = (incoming: LiveState) => {
      setState((shown) => (shown && shown.revision > incoming.revision ? shown : incoming));
    };
    const stop = bridge.onState(accept);
    void bridge.getState().then(accept);
    return stop;
  }, [bridge]);
  return state;
}
