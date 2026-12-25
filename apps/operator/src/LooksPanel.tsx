import { useRef } from "react";
import type { Look, Theme } from "@bth/core";
import { en, Screen } from "@bth/ui";
import { pictureFiles } from "./readPicture";

export type Scope = "church" | "song";

interface LooksPanelProps {
  themes: Theme[];
  /** The theme that is in use for the scope. Null when the song follows the church. */
  chosen: string | null;
  scope: Scope;
  /** The open song's title, or null when no song is open. */
  song: string | null;
  adding: boolean;
  onScope: (scope: Scope) => void;
  onChoose: (id: string | null) => void;
  onCustomize: () => void;
  onAdd: (file: File) => void;
  onImport: () => void;
}

export function LooksPanel(props: LooksPanelProps) {
  const { themes, chosen, scope, song, adding, onScope, onChoose } = props;
  return (
    <div className="looks">
      <div className="thumbnails">
        {song !== null && (
          <fieldset className="choice">
            <legend>{en.lookFor}</legend>
            <button
              type="button"
              aria-pressed={scope === "church"}
              onClick={() => onScope("church")}
            >
              {en.wholeChurch}
            </button>
            <button type="button" aria-pressed={scope === "song"} onClick={() => onScope("song")}>
              {en.thisSong}
            </button>
          </fieldset>
        )}
        {scope === "song" && (
          <button
            type="button"
            className="same"
            aria-pressed={chosen === null}
            onClick={() => onChoose(null)}
          >
            {en.sameAsChurch}
          </button>
        )}
        <ThemeButtons {...{ themes, chosen, onChoose }} />
        <small>{en.looksHint}</small>
        <button type="button" className="quiet" onClick={props.onImport}>
          {en.importTheme}
        </button>
      </div>
      <div className="actions">
        <button type="button" className="main" onClick={props.onCustomize}>
          {en.customize}
        </button>
        <AddPicture busy={adding} onAdd={props.onAdd} />
      </div>
    </div>
  );
}

interface ThemeButtonsProps {
  themes: Theme[];
  chosen: string | null;
  onChoose: (id: string) => void;
}

export function ThemeButtons(props: ThemeButtonsProps) {
  return props.themes.map(({ id, name, look }) => (
    <button
      key={id}
      type="button"
      aria-pressed={props.chosen === id}
      onClick={() => props.onChoose(id)}
    >
      <Thumbnail look={look} />
      <span>{name}</span>
    </button>
  ));
}

function Thumbnail({ look }: { look: Look }) {
  return (
    <span className="thumbnail" aria-hidden="true">
      <Screen slide={{ id: "", text: en.sampleShort, look }} still />
    </span>
  );
}

interface AddPictureProps {
  busy: boolean;
  onAdd: (file: File) => void;
  label?: string;
  accept?: string;
}

export function AddPicture({ busy, onAdd, label, accept = pictureFiles }: AddPictureProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? en.addingPicture : (label ?? en.addPicture)}
      </button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        aria-label={label ?? en.addPicture}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared, so the same file can be chosen again.
          event.target.value = "";
          if (file) onAdd(file);
        }}
      />
    </>
  );
}
