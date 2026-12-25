import { useEffect, useRef, useState } from "react";

/** Long enough that a child does not do it by accident. */
const HOLD_TIME = 1200;

/** Works only when it is held down, with the mouse, a finger or the keyboard. */
export function HoldButton({ label, onHeld }: { label: string; onHeld: () => void }) {
  const [isHeld, setIsHeld] = useState(false);
  const latest = useRef(onHeld);
  useEffect(() => {
    latest.current = onHeld;
  });
  useEffect(() => {
    if (!isHeld) return undefined;
    const timer = setTimeout(() => latest.current(), HOLD_TIME);
    return () => clearTimeout(timer);
  }, [isHeld]);
  const release = () => setIsHeld(false);
  return (
    <button
      type="button"
      className="hold"
      data-held={isHeld}
      onPointerDown={() => setIsHeld(true)}
      onPointerUp={release}
      onPointerLeave={release}
      onPointerCancel={release}
      onKeyDown={({ key }) => (key === "Enter" || key === " ") && setIsHeld(true)}
      onKeyUp={release}
      onBlur={release}
    >
      {label}
    </button>
  );
}
