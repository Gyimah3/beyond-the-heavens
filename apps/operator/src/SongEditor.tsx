import { useEffect, useRef, useState } from "react";
import { playOrder } from "@bth/core";
import type { Song } from "@bth/core";
import { en } from "@bth/ui";
import { fieldsToSong, songToFields } from "./editSong";
import type { SongFields } from "./editSong";

interface SongEditorProps {
  song: Song;
  /** The hymnals of this church, to choose from. Others can be typed. */
  hymnals: string[];
  /** Called on every change, so the Preview follows. */
  onChange: (song: Song) => void;
  onSave: (song: Song) => void;
  onCancel: () => void;
  onDelete: () => void;
}

export function SongEditor(props: SongEditorProps) {
  const { song, onChange, onSave, onCancel, onDelete } = props;
  const [saved] = useState(() => songToFields(song));
  const [fields, setFields] = useState(saved);
  const [original] = useState(song);
  const [confirming, setConfirming] = useState(false);

  const words = useRef<HTMLTextAreaElement>(null);
  useEffect(() => words.current?.focus(), []);

  const { song: edited, unknown } = fieldsToSong(original, fields);
  const isNew = original.id === "";
  const isChanged = Object.entries(fields).some(([name, value]) => {
    return value !== saved[name as keyof SongFields];
  });

  const bind = (name: keyof SongFields) => ({
    id: `song-${name}`,
    value: fields[name],
    onChange: (event: { target: { value: string } }) => {
      const next = { ...fields, [name]: event.target.value };
      setFields(next);
      setConfirming(false);
      onChange(fieldsToSong(original, next).song);
    },
  });
  const textField = (name: keyof SongFields, label: string, placeholder = "") => (
    <p>
      <label htmlFor={`song-${name}`}>{label}</label>
      <input type="text" placeholder={placeholder} {...bind(name)} />
    </p>
  );

  return (
    <form
      className="song-editor"
      onSubmit={(event) => {
        event.preventDefault();
        if (edited.sections.length > 0) onSave(edited);
      }}
    >
      <h2>{isNew ? en.newSong : en.editSong}</h2>
      <div className="fields">
        {textField("title", en.songTitle, fields.title === "" ? edited.title : "")}
        <p className="words">
          <label htmlFor="song-words">{en.songWords}</label>
          <textarea aria-describedby="words-hint" ref={words} {...bind("words")} />
          <small id="words-hint">{en.songWordsHint}</small>
        </p>
        <details>
          <summary>{en.songDetails}</summary>
          {textField("order", en.songOrder, playOrder({ ...edited, order: [] }).join(" "))}
          {unknown.length > 0 && <output>{en.songOrderUnknown(unknown.join(", "))}</output>}
          {textField("author", en.songAuthor)}
          {textField("copyright", en.songCopyright)}
          {textField("ccli", en.songCcli)}
          <p>
            <label htmlFor="song-hymnal">{en.songHymnal}</label>
            <input type="text" list="hymnals" {...bind("hymnal")} />
            <datalist id="hymnals">
              {props.hymnals.map((hymnal) => (
                <option key={hymnal} value={hymnal}>
                  {hymnal}
                </option>
              ))}
            </datalist>
          </p>
          {textField("number", en.songNumber)}
          {!isNew && (
            <button type="button" className="quiet" onClick={onDelete}>
              {en.deleteSong}
            </button>
          )}
        </details>
      </div>
      <div className="actions">
        <button type="submit" className="main" disabled={edited.sections.length === 0}>
          {en.save}
        </button>
        <button
          type="button"
          onClick={() => (isChanged && !confirming ? setConfirming(true) : onCancel())}
        >
          {confirming ? en.discard : en.cancel}
        </button>
      </div>
    </form>
  );
}
