import type { ProjectorChoice, ProjectorStatus } from "@bth/protocol";
import { en } from "@bth/ui";

interface ProjectorPickerProps {
  status: ProjectorStatus;
  onChoose: (choice: ProjectorChoice | null) => void;
  /** For a projector that the computer does not see. */
  onHelp?: () => void;
}

const MISSING = "missing";
const HELP = "help";

export function ProjectorPicker({ status, onChoose, onHelp }: ProjectorPickerProps) {
  const { displays, choice, output } = status;
  const missing = output === "disconnected" && choice?.type === "display" ? choice : null;

  const choose = (value: string) => {
    if (value === MISSING) return;
    if (value === HELP) onHelp?.();
    if (value === "off") onChoose(null);
    if (value === "window") onChoose({ type: "window" });
    const display = displays.find((candidate) => `${candidate.id}` === value);
    if (display) {
      const { id, label, width, height } = display;
      onChoose({ type: "display", id, label, width, height });
    }
  };

  return (
    <label className="picker">
      {en.projector}
      <select
        value={selectedValue(status)}
        onChange={(event) => {
          choose(event.target.value);
          // Gives the keyboard back to the slides.
          event.target.blur();
        }}
      >
        <option value="off">{en.projectorOff}</option>
        {displays.map((display) => (
          <option key={display.id} value={display.id} disabled={display.hasOperator}>
            {en.projectorDisplay(display.label, display.width, display.height)}
            {display.hasOperator && ` – ${en.operatorIsHere}`}
          </option>
        ))}
        {missing && (
          <option value={MISSING}>
            {en.projectorDisplay(missing.label, missing.width, missing.height)} – {en.notConnected}
          </option>
        )}
        <option value="window">{en.projectorWindow}</option>
        {onHelp && <option value={HELP}>{en.projectorNotHere}</option>}
      </select>
    </label>
  );
}

function selectedValue({ choice, output }: ProjectorStatus): string {
  if (choice === null) return "off";
  if (choice.type === "window") return "window";
  return output === "disconnected" ? MISSING : `${choice.id}`;
}
