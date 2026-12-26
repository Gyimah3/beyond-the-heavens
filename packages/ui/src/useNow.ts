import { useEffect, useState } from "react";

/** Tells the time again every so often, on the whole of it. */
export function useNow(every: number): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      // A little late rather than early, or the same moment would come twice.
      timer = setTimeout(
        () => {
          setNow(Date.now());
          wait();
        },
        every - (Date.now() % every) + 5,
      );
    };
    wait();
    return () => clearTimeout(timer);
  }, [every]);
  return now;
}
