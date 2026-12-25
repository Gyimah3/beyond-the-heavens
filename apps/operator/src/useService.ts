import { useRef, useState } from "react";
import { newService } from "@bth/core";
import type { Service, ServiceTemplate } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";

const newId = () => crypto.randomUUID();

/** The service that is open. Every change is saved at once. */
export function useService(
  bridge: OperatorBridge,
  saved: Service | null,
  onOpened: (id: string | null) => void,
  onNotSaved: () => void,
) {
  const [service, setService] = useState(saved);
  const [current, setCurrent] = useState<string | null>(null);
  const [isSaved, setIsSaved] = useState(true);
  // Two changes may come before the screen is drawn again. Neither may be lost.
  const latest = useRef(saved);
  const latestSave = useRef(0);

  const show = (next: Service | null) => {
    latest.current = next;
    setService(next);
  };
  const keep = (next: Service) => {
    show(next);
    setIsSaved(false);
    const save = (latestSave.current += 1);
    bridge.saveService(next).then(() => {
      if (save === latestSave.current) setIsSaved(true);
    }, onNotSaved);
  };
  const open = (next: Service | null) => {
    show(next);
    setIsSaved(true);
    setCurrent(null);
    onOpened(next?.id ?? null);
  };

  return {
    service,
    current,
    isSaved,
    setCurrent,
    open,
    change: (how: (service: Service) => Service) => {
      if (latest.current) keep(how(latest.current));
    },
    /** Starts from a template or from another service. Returns what it made. */
    start: (from: Pick<ServiceTemplate, "name" | "parts"> | Service): Service => {
      const made = "items" in from ? from : newService(from, newId);
      const next = { ...made, id: newId() };
      open(next);
      keep(next);
      return next;
    },
    newId,
  };
}
