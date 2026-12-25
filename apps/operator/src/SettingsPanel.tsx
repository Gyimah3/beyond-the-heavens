import { fontNames, themes } from "@bth/core";
import type { FontName, ThemeName } from "@bth/core";
import type { SongSettings } from "@bth/protocol";
import { en } from "@bth/ui";

const lineChoices = [2, 3, 4, 5, 6, 8];

interface SettingsPanelProps {
  settings: SongSettings;
  profiles: { id: string; name: string }[];
  onChange: (settings: SongSettings) => void;
  onImport: () => void;
  onExport: () => void;
}

export function SettingsPanel(props: SettingsPanelProps) {
  const { settings, profiles, onChange } = props;
  return (
    <div className="settings">
      <p>
        <label htmlFor="church">{en.church}</label>
        <select
          id="church"
          aria-describedby="church-hint"
          value={settings.profile}
          onChange={(event) => onChange({ ...settings, profile: event.target.value })}
        >
          {profiles.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <small id="church-hint">{en.churchHint}</small>
      </p>
      <fieldset>
        <legend>{en.theme}</legend>
        {(Object.keys(themes) as ThemeName[]).map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={settings.theme === name}
            onClick={() => onChange({ ...settings, theme: name })}
          >
            <i aria-hidden="true" style={{ background: themes[name].background }} />
            {en.themeNames[name]}
          </button>
        ))}
      </fieldset>
      <p>
        <label htmlFor="font">{en.font}</label>
        <select
          id="font"
          value={settings.font ?? ""}
          onChange={(event) => {
            onChange({ ...settings, font: (event.target.value || null) as FontName | null });
          }}
        >
          <option value="">{en.fontOfTheme}</option>
          {fontNames.map((name) => (
            <option key={name} value={name}>
              {en.fontNames[name]}
            </option>
          ))}
        </select>
      </p>
      <p>
        <label htmlFor="lines">{en.lines}</label>
        <select
          id="lines"
          value={settings.lines}
          onChange={(event) => onChange({ ...settings, lines: Number(event.target.value) })}
        >
          {lineChoices.map((count) => (
            <option key={count}>{count}</option>
          ))}
        </select>
        <small>{en.settingsHint}</small>
      </p>
      <fieldset>
        <legend>{en.songFiles}</legend>
        <button type="button" onClick={props.onImport}>
          {en.importSongs}
        </button>
        <button type="button" onClick={props.onExport}>
          {en.exportSongs}
        </button>
        <small>{en.songFilesHint}</small>
      </fieldset>
    </div>
  );
}
