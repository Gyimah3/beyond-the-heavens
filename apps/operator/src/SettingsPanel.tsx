import type { BibleInfo } from "@bth/core";
import type { ChurchProfile, SongSettings } from "@bth/protocol";
import { en, Screen } from "@bth/ui";
import { AddPicture } from "./LooksPanel";
import { PlaceFields } from "./PlaceFields";

const lineChoices = [2, 3, 4, 5, 6, 8];

interface SettingsPanelProps {
  settings: SongSettings;
  profiles: ChurchProfile[];
  bibles: BibleInfo[];
  onChange: (part: Partial<SongSettings>) => void;
  adding: boolean;
  onLogo: (file: File) => void;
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
          onChange={(event) => onChange({ profile: event.target.value })}
        >
          {profiles.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <small id="church-hint">{en.churchHint}</small>
      </p>
      <PlaceFields {...{ settings, profiles, bibles: props.bibles, onChange }} />
      <p>
        <label htmlFor="church-name">{en.churchName}</label>
        <input
          id="church-name"
          type="text"
          maxLength={200}
          autoComplete="off"
          value={settings.churchName}
          onChange={(event) => onChange({ churchName: event.target.value })}
        />
      </p>
      <fieldset>
        <legend>{en.churchLogo}</legend>
        <span className="thumbnail">
          <Screen slide={null} cover="logo" logo={settings.logo} still />
        </span>
        <AddPicture
          busy={props.adding}
          label={en.chooseLogo}
          accept="image/*"
          onAdd={props.onLogo}
        />
        {settings.logo && (
          <button type="button" className="quiet" onClick={() => onChange({ logo: null })}>
            {en.doveLogo}
          </button>
        )}
        <small>{en.churchLogoHint}</small>
      </fieldset>
      <p>
        <label htmlFor="lines">{en.lines}</label>
        <select
          id="lines"
          value={settings.lines}
          onChange={(event) => onChange({ lines: Number(event.target.value) })}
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
      <details>
        <summary>{en.bibleSources}</summary>
        <dl>
          {props.bibles.map(({ id, name, credit }) => (
            <div key={id}>
              <dt>{name}</dt>
              <dd>{credit}</dd>
            </div>
          ))}
        </dl>
      </details>
    </div>
  );
}
