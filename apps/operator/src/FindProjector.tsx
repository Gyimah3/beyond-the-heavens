import { useEffect, useState } from "react";
import type { DisplayInfo, ProjectorChoice, ProjectorStatus } from "@bth/protocol";
import { en } from "@bth/ui";

interface FindProjectorProps {
  status: ProjectorStatus;
  /** What the other screens use. */
  taken: (ProjectorChoice | null)[];
  isAsked: boolean;
  onSettings: () => void;
  onChoose: (choice: ProjectorChoice) => void;
  onClose: () => void;
}

const KEY = "not-projectors";
const nameOf = ({ label, width, height }: DisplayInfo) => en.projectorDisplay(label, width, height);

function readRefused(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one) => typeof one === "string") : [];
  } catch {
    return [];
  }
}

/** Offers a projector that was plugged in, and helps when the computer does not see one. */
export function FindProjector(props: FindProjectorProps) {
  const { status, taken, isAsked, onChoose, onClose } = props;
  const { displays, choice, output } = status;
  const [refused, setRefused] = useState(readRefused);
  const isNeeded = choice?.type !== "display" || output === "disconnected";
  const takenIds = taken.flatMap((one) => (one?.type === "display" ? one.id : []));
  // The screen of the laptop is for the operator, also while this window is somewhere else.
  const free = displays.filter(
    ({ id, hasOperator, isBuiltIn }) => !hasOperator && !isBuiltIn && !takenIds.includes(id),
  );
  // Who asks for help sees every screen again.
  const offered = isNeeded
    ? free.filter((display) => isAsked || !refused.includes(nameOf(display)))
    : [];
  const isFound = isAsked && !isNeeded;
  useEffect(() => {
    if (isFound) onClose();
  }, [isFound, onClose]);

  if (offered.length > 0) {
    const isOne = offered.length === 1;
    const refuse = () => {
      const names = [...new Set([...refused, ...offered.map(nameOf)])];
      localStorage.setItem(KEY, JSON.stringify(names));
      setRefused(names);
      onClose();
    };
    return (
      <div className="notice found">
        <output>{isOne ? en.screenPluggedIn(nameOf(offered[0]!)) : en.screensPluggedIn}</output>
        {offered.map((display) => (
          <button
            key={display.id}
            type="button"
            className="primary"
            onClick={() => {
              const { id, label, width, height } = display;
              onChoose({ type: "display", id, label, width, height });
              onClose();
            }}
          >
            {isOne ? en.useAsProjector : nameOf(display)}
          </button>
        ))}
        <button type="button" className="quiet" onClick={refuse}>
          {en.notNow}
        </button>
      </div>
    );
  }
  if (!isAsked) return null;
  const words = en.findProjector;
  return (
    <section className="find-projector" aria-label={words.title}>
      <div>
        <p>
          {words.copies} <b>{words.howTo[system]}</b>
        </p>
        <p>{words.nothing}</p>
      </div>
      {system !== "other" && (
        <button type="button" onClick={props.onSettings}>
          {words.settings}
        </button>
      )}
      <button type="button" className="quiet" onClick={onClose}>
        {en.close}
      </button>
    </section>
  );
}

const system = navigator.platform.startsWith("Mac")
  ? "mac"
  : navigator.platform.startsWith("Win")
    ? "windows"
    : "other";
