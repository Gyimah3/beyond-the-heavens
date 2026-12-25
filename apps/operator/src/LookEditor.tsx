import { useEffect, useState } from "react";
import { alignments, builtInThemes, dimFor, isMoving, isReadable, places } from "@bth/core";
import type { Look, Picture, Theme } from "@bth/core";
import { en, Screen } from "@bth/ui";
import { AddPicture } from "./LooksPanel";
import { localFonts } from "./localFonts";

const ownFonts = ["clear", "serif", "wide"] as const;

interface LookEditorProps {
  theme: Theme;
  pictures: Picture[];
  adding: boolean;
  /** Called on every change, so the Preview follows. */
  onChange: (theme: Theme) => void;
  onSave: (theme: Theme) => void;
  onCancel: () => void;
  onRemove: () => void;
  onAdd: (file: File) => void;
  onExport: () => void;
}

export function LookEditor(props: LookEditorProps) {
  const { theme, pictures, onChange } = props;
  const { look } = theme;
  const [fonts, setFonts] = useState<string[]>([]);
  useEffect(() => {
    void localFonts().then(setFonts);
  }, []);

  const picture = pictures.find(({ id }) => id === look.picture);
  const change = (part: Partial<Look>) => onChange({ ...theme, look: { ...look, ...part } });
  const choosePicture = (next: Picture | null) => {
    const { picture: _old, ...rest } = look;
    onChange({ ...theme, look: next ? withPicture(rest, next) : { ...rest, dim: 0 } });
  };
  const original = builtInThemes.find(({ id }) => id === theme.id);
  const isNew = theme.id === "";
  const fontNames =
    fonts.includes(look.font) || isOwnFont(look.font) ? fonts : [look.font, ...fonts];

  const check = (name: "bold" | "capitals" | "shadow" | "outline" | "drift" | "fade") => (
    <label className="check">
      <input
        type="checkbox"
        checked={look[name]}
        onChange={(event) => change({ [name]: event.target.checked })}
      />
      {en.lookOptions[name]}
    </label>
  );

  return (
    <form
      className="look-editor"
      onSubmit={(event) => {
        event.preventDefault();
        props.onSave(theme);
      }}
    >
      <h2>{isNew ? en.newLook : en.customizeLook(theme.name)}</h2>
      <div className="fields">
        <p>
          <label htmlFor="look-name">{en.lookName}</label>
          <input
            id="look-name"
            type="text"
            required
            maxLength={100}
            value={theme.name}
            onChange={(event) => onChange({ ...theme, name: event.target.value })}
          />
        </p>

        <fieldset>
          <legend>{en.background}</legend>
          <div className="pictures">
            <button
              type="button"
              className="same"
              aria-pressed={!look.picture}
              onClick={() => choosePicture(null)}
            >
              {en.onlyColor}
            </button>
            {pictures.map((one) => (
              <button
                key={one.id}
                type="button"
                title={one.name}
                aria-label={one.name}
                aria-pressed={look.picture === one.id}
                onClick={() => choosePicture(one)}
              >
                <span className="thumbnail">
                  <Screen
                    slide={{ id: "", text: "", look: { ...look, picture: one.id, dim: 0 } }}
                    still
                  />
                </span>
              </button>
            ))}
          </div>
          <AddPicture busy={props.adding} onAdd={props.onAdd} />
          {look.picture ? (
            <>
              <label htmlFor="look-dim">{en.dim}</label>
              <input
                id="look-dim"
                type="range"
                min={0}
                max={90}
                step={5}
                value={look.dim}
                onChange={(event) => change({ dim: Number(event.target.value) })}
              />
              {!isMoving(look.picture) && check("drift")}
            </>
          ) : (
            <div className="colors">
              <label>
                <input
                  type="color"
                  value={look.background}
                  onChange={(event) => change({ background: event.target.value })}
                />
                {en.color}
              </label>
              <label>
                <input
                  type="color"
                  value={look.glow ?? look.background}
                  onChange={(event) => change({ glow: event.target.value })}
                />
                {en.glow}
              </label>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>{en.words}</legend>
          <label htmlFor="look-font" className="spoken">
            {en.font}
          </label>
          <select
            id="look-font"
            value={look.font}
            onChange={(event) => change({ font: event.target.value })}
          >
            {ownFonts.map((name) => (
              <option key={name} value={name}>
                {en.fontNames[name]}
              </option>
            ))}
            {fontNames.length > 0 && (
              <optgroup label={en.fontsHere}>
                {fontNames.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </optgroup>
            )}
          </select>
          <div className="colors">
            <label>
              <input
                type="color"
                value={look.color}
                onChange={(event) => {
                  const color = event.target.value;
                  change({ color, ...(picture && { dim: dimFor({ color }, picture) }) });
                }}
              />
              {en.color}
            </label>
          </div>
          {!isReadable(look, picture) && (
            <output className="warning">
              {en.hardToRead}
              {picture && (
                <button type="button" onClick={() => change({ dim: dimFor(look, picture) })}>
                  {en.fixIt}
                </button>
              )}
            </output>
          )}
          <label htmlFor="look-size">{en.size}</label>
          <input
            id="look-size"
            type="range"
            min={40}
            max={160}
            step={5}
            value={look.size}
            onChange={(event) => change({ size: Number(event.target.value) })}
          />
          <div className="checks">
            {check("bold")}
            {check("capitals")}
            {check("shadow")}
            {check("outline")}
          </div>
        </fieldset>

        <fieldset className="choice three">
          <legend>{en.position}</legend>
          {alignments.map((align) => (
            <button
              key={align}
              type="button"
              aria-pressed={look.align === align}
              onClick={() => change({ align })}
            >
              {en.alignments[align]}
            </button>
          ))}
          {places.map((place) => (
            <button
              key={place}
              type="button"
              aria-pressed={look.place === place}
              onClick={() => change({ place })}
            >
              {en.places[place]}
            </button>
          ))}
        </fieldset>
        {check("fade")}

        {!isNew && (
          <div className="look-actions">
            <button type="button" onClick={() => props.onSave({ ...theme, id: "" })}>
              {en.saveAsNew}
            </button>
            <button type="button" onClick={props.onExport}>
              {en.exportTheme}
            </button>
            <button type="button" className="quiet" onClick={props.onRemove}>
              {original ? en.backToOriginal : en.deleteLook}
            </button>
          </div>
        )}
      </div>
      <div className="actions">
        <button type="submit" className="main">
          {en.save}
        </button>
        <button type="button" onClick={props.onCancel}>
          {en.cancel}
        </button>
      </div>
    </form>
  );
}

/** Puts a picture behind the words and keeps the words readable. */
export function withPicture(look: Omit<Look, "picture">, picture: Picture): Look {
  return {
    ...look,
    picture: picture.id,
    dim: dimFor(look, picture),
    shadow: true,
    drift: !isMoving(picture.id),
  };
}

const isOwnFont = (font: string) => (ownFonts as readonly string[]).includes(font);
