import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, ReactNode, RefObject } from "react";
import { en } from "@bth/ui";
import { Icon } from "./icons";
import type { IconName } from "./icons";

/** Keeps the caret in the words while someone presses a button. */
export const keepFocus = {
  onMouseDown: (event: React.MouseEvent) => event.preventDefault(),
};

interface ToolProps {
  icon?: IconName;
  label: string;
  /** Shown after the name when the mouse rests on it. */
  keys?: string | undefined;
  /** Writes the name below the picture. */
  large?: boolean;
  /** Writes the name beside the picture. */
  named?: boolean;
  short?: string;
  on?: boolean | undefined;
  disabled?: boolean | undefined;
  onPress: () => void;
  children?: ReactNode;
}

export function Tool(props: ToolProps) {
  const { icon, label, keys, large, named, short, on, disabled, onPress, children } = props;
  return (
    <button
      type="button"
      className="tool"
      data-large={large}
      aria-label={label}
      title={keys ? `${label} (${keys})` : label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onPress}
      {...keepFocus}
    >
      {children ?? (icon && <Icon name={icon} />)}
      {(large || named) && <span>{short ?? label}</span>}
    </button>
  );
}

interface GroupProps {
  label: string;
  /** What these tools work on, when that is not clear. */
  hint?: string | undefined;
  /** What a small window does with it: only the pictures, or nothing where keys do the same. */
  side?: "icons" | "keys";
  children: ReactNode;
}

export function Group({ label, hint, side, children }: GroupProps) {
  const name = hint ? `${label}: ${hint}` : label;
  return (
    <fieldset className="tool-group" aria-label={name} data-side={side}>
      <div className="tool-rows">{children}</div>
      <small aria-hidden="true">{name}</small>
    </fieldset>
  );
}

/** Two short rows in the height of one large button. */
export const Rows = ({ children }: { children: ReactNode }) => (
  <div className="tool-pair">{children}</div>
);
export const Row = ({ children }: { children: ReactNode }) => (
  <div className="tool-row">{children}</div>
);

interface MenuProps {
  icon?: IconName;
  label: string;
  short?: string;
  large?: boolean;
  named?: boolean;
  disabled?: boolean | undefined;
  /** Instead of the picture. */
  face?: ReactNode;
  className?: string;
  onOpen?: () => void;
  onClose?: () => void;
  children: (close: () => void) => ReactNode;
}

/** A button that opens a small window below it. Escape or a click elsewhere closes it. */
export function Menu(props: MenuProps) {
  const { icon, label, short, large, named, disabled, face, className, children } = props;
  const id = useId();
  const anchor = `--${id.replace(/[^\w]/g, "")}`;
  const button = useRef<HTMLButtonElement>(null);
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const close = () => panel?.hidePopover();
  return (
    <>
      <button
        ref={button}
        type="button"
        className="tool"
        data-large={large}
        data-menu=""
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-haspopup="true"
        disabled={disabled}
        popoverTarget={id}
        style={{ anchorName: anchor } as CSSProperties}
        {...keepFocus}
      >
        {face ?? (icon && <Icon name={icon} />)}
        {(large || named) && <span>{short ?? label}</span>}
        <Icon name="more" />
      </button>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrows help in it */}
      <div
        id={id}
        ref={setPanel}
        popover="auto"
        className={`menu ${className ?? ""}`}
        style={{ positionAnchor: anchor } as CSSProperties}
        onToggle={(event) => {
          const isOpen = event.newState === "open";
          setOpen(isOpen);
          if (isOpen) props.onOpen?.();
          else props.onClose?.();
        }}
        onKeyDown={moveInMenu}
      >
        {open && <MenuBody opener={button}>{children(close)}</MenuBody>}
      </div>
    </>
  );
}

/** Someone who opened the menu with the keyboard goes on with the keyboard. */
function MenuBody(props: { opener: RefObject<HTMLButtonElement | null>; children: ReactNode }) {
  const { opener, children } = props;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (document.activeElement !== opener.current) return;
    body.current?.querySelector<HTMLElement>("button:enabled, input")?.focus();
  }, [opener]);
  return (
    <div ref={body} className="menu-body">
      {children}
    </div>
  );
}

/** The arrows go through the buttons of a menu, in any arrangement. */
export function moveInMenu(event: React.KeyboardEvent<HTMLElement>): void {
  const target = event.target as HTMLElement;
  if (target.matches("input, select, textarea")) return;
  const directions = {
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  };
  const direction = directions[event.key as keyof typeof directions];
  if (!direction) return;
  event.preventDefault();
  event.stopPropagation();
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>("button:enabled")];
  const middle = (element: HTMLElement) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return [left + width / 2, top + height / 2] as const;
  };
  if (!buttons.includes(target)) return buttons[0]?.focus();
  const [x, y] = middle(target);
  const [dx, dy] = direction as [number, number];
  let best: HTMLElement | undefined;
  let least = Infinity;
  for (const button of buttons) {
    const [bx, by] = middle(button);
    const ahead = (bx - x) * dx + (by - y) * dy;
    if (button === target || ahead < 4) continue;
    const distance = ahead + 3 * Math.abs((bx - x) * dy + (by - y) * dx);
    if (distance < least) [best, least] = [button, distance];
  }
  best?.focus();
}

interface ItemProps {
  icon?: IconName | undefined;
  label: string;
  keys?: string | undefined;
  on?: boolean | undefined;
  disabled?: boolean | undefined;
  onPress: () => void;
  children?: ReactNode;
}

/** One line of a menu. */
export function Item({ icon, label, keys, on, disabled, onPress, children }: ItemProps) {
  return (
    <button
      type="button"
      className="item"
      aria-pressed={on}
      disabled={disabled}
      onClick={onPress}
      {...keepFocus}
    >
      {icon ? <Icon name={icon} /> : children}
      <span>{label}</span>
      {keys && <kbd aria-hidden="true">{keys}</kbd>}
    </button>
  );
}

interface NumberFieldProps {
  label: string;
  value: number | null;
  least: number;
  most: number;
  unit?: string;
  step?: number;
  onChange: (value: number) => void;
}

/** A number that counts once it is complete: with Enter, the arrows, or when leaving. */
export function NumberField(props: NumberFieldProps) {
  const { label, value, least, most, unit, step = 1, onChange } = props;
  const shown = value === null ? "" : `${Math.round(value * 10) / 10}`;
  const [typed, setTyped] = useState<string | null>(null);
  const take = (text: string) => {
    setTyped(null);
    const number = parseFloat(text.replace(",", "."));
    if (Number.isFinite(number) && text !== shown)
      onChange(Math.min(Math.max(number, least), most));
  };
  return (
    <label className="number-field">
      <span>{label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={typed ?? shown}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setTyped(event.target.value)}
        onBlur={(event) => typed !== null && take(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") take(event.currentTarget.value);
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          const by = event.key === "ArrowUp" ? step : -step;
          const now = parseFloat(event.currentTarget.value) || 0;
          setTyped(null);
          onChange(Math.min(Math.max(now + by, least), most));
        }}
      />
      {unit && <span aria-hidden="true">{unit}</span>}
    </label>
  );
}

const isMac = navigator.platform.startsWith("Mac");

/** Names the keys as they are written on this computer's keyboard. */
export const keysOf = (keys: string): string =>
  isMac ? keys.replace("Ctrl+", "⌘").replace("Shift+", "⇧").replace("Alt+", "⌥") : keys;

export const editorWords = en.slideEditor;
