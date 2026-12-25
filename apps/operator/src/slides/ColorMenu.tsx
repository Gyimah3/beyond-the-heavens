import { useState } from "react";
import { hexColor, themeColors } from "@bth/core";
import type { Color, Palette } from "@bth/core";
import { editorWords as say, keepFocus, Menu } from "./controls";
import { Icon } from "./icons";
import type { IconName } from "./icons";

const shades = [0, 80, 60, 40, -25, -50];
const plain = [
  "#c0202b",
  "#e8590c",
  "#f4bd3f",
  "#7cb518",
  "#1f7a3d",
  "#1fa2b8",
  "#1b45a8",
  "#0a1632",
  "#7b2cbf",
  "#000000",
  "#ffffff",
];

interface ColorMenuProps {
  icon: IconName;
  label: string;
  short?: string;
  named?: boolean;
  colors: Palette;
  /** Null when what is selected has several. */
  value: Color | null | undefined;
  /** The name of the choice that takes the colour away. */
  none?: string;
  disabled?: boolean;
  onChange: (color: Color | null) => void;
}

/** Colours of the theme come first. They change when someone chooses another theme. */
export function ColorMenu(props: ColorMenuProps) {
  const { icon, label, colors, value, none, onChange } = props;
  const shown = value ? hexColor(value, colors) : undefined;
  return (
    <Menu
      label={label}
      {...(props.short && { short: props.short })}
      {...(props.named && { named: true })}
      disabled={props.disabled}
      className="color-menu"
      face={
        <span className="color-face">
          <Icon name={icon} />
          <i style={{ background: shown ?? "transparent" }} />
        </span>
      }
    >
      {(close) => (
        <ColorChoices
          {...{ colors, value, none }}
          onChange={(color) => {
            onChange(color);
            close();
          }}
        />
      )}
    </Menu>
  );
}

interface ColorChoicesProps {
  colors: Palette;
  value: Color | null | undefined;
  none?: string | undefined;
  onChange: (color: Color | null) => void;
}

export function ColorChoices({ colors, value, none, onChange }: ColorChoicesProps) {
  const [own, setOwn] = useState(() => (value ? hexColor(value, colors) : "#ffffff"));
  const swatch = (color: Color, name: string) => (
    <button
      key={color}
      type="button"
      className="swatch"
      aria-label={name}
      title={name}
      aria-pressed={value === color}
      style={{ background: hexColor(color, colors) }}
      onClick={() => onChange(color)}
      {...keepFocus}
    />
  );
  return (
    <>
      {none && (
        <button type="button" className="item" onClick={() => onChange(null)} {...keepFocus}>
          <Icon name="close" />
          <span>{none}</span>
        </button>
      )}
      <h2>{say.themeColors}</h2>
      <div className="swatches">
        {shades.map((shade) =>
          themeColors.map((name) =>
            swatch(shade === 0 ? name : `${name}:${shade}`, say.themeColor(name, shade)),
          ),
        )}
      </div>
      <h2>{say.otherColors}</h2>
      <div className="swatches">
        {plain.map((hex) => swatch(hex, say.colorNames[hex as keyof typeof say.colorNames]))}
      </div>
      <div className="own-color">
        <label>
          <span>{say.ownColor}</span>
          <input type="color" value={own} onChange={(event) => setOwn(event.target.value)} />
        </label>
        <button type="button" onClick={() => onChange(own)}>
          {say.takeColor}
        </button>
      </div>
    </>
  );
}
