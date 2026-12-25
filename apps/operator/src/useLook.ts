import { useLayoutEffect, useState } from "react";

export type Look = "service" | "daylight";

const KEY = "look";

/** Dark for a service with the lights down, light for preparing in daylight. */
export function useLook(): [Look, (look: Look) => void] {
  const [look, setLook] = useState<Look>(() =>
    localStorage.getItem(KEY) === "daylight" ? "daylight" : "service",
  );
  useLayoutEffect(() => {
    document.documentElement.dataset["look"] = look;
    localStorage.setItem(KEY, look);
  }, [look]);
  return [look, setLook];
}
