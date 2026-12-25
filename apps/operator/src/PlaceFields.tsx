import { languagesFor } from "@bth/core";
import type { BibleInfo } from "@bth/core";
import type { ChurchProfile, SongSettings } from "@bth/protocol";
import { en } from "@bth/ui";
import { countries } from "./countries";

interface PlaceFieldsProps {
  settings: SongSettings;
  profiles: ChurchProfile[];
  bibles: BibleInfo[];
  onChange: (part: Partial<SongSettings>) => void;
}

const USUAL_BIBLE = "kjv";

/** Where a church is and what it speaks. The first language is the main one. */
export function PlaceFields({ settings, profiles, bibles, onChange }: PlaceFieldsProps) {
  const [main = "English", ...others] = settings.languages;
  const profile = profiles.find(({ id }) => id === settings.profile);
  const inBibles = bibles.map(({ language }) => language);
  const offered = languagesFor(profile ?? { hymnals: [], local: [] }, settings.country, inBibles);
  // One that was chosen for another church stays visible, or nobody could take it away.
  const all = [...new Set([...offered, ...settings.languages])];

  const chooseMain = (language: string) => {
    const languages = [language, ...settings.languages.filter((one) => one !== language)];
    const isFine = bibles.some(({ id, language: of }) => id === settings.bible && of === language);
    const inLanguage = bibles.filter((one) => one.language === language);
    const bible = inLanguage.find(({ id }) => id === USUAL_BIBLE) ?? inLanguage[0];
    onChange({ languages, ...(!isFine && bible && { bible: bible.id }) });
  };

  return (
    <div className="place">
      <p>
        <label htmlFor="country">{en.country}</label>
        <select
          id="country"
          value={settings.country}
          onChange={(event) => onChange({ country: event.target.value })}
        >
          <option value="">{en.noCountry}</option>
          {countries.map(({ code, name }) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </p>
      <p>
        <label htmlFor="main-language">{en.mainLanguage}</label>
        <select
          id="main-language"
          aria-describedby="main-language-hint"
          value={main}
          onChange={(event) => chooseMain(event.target.value)}
        >
          {all.map((language) => (
            <option key={language}>{language}</option>
          ))}
        </select>
        <small id="main-language-hint">
          {inBibles.includes(main) ? en.mainLanguageHint : en.noBibleYet(main)}
        </small>
      </p>
      <fieldset>
        <legend>{en.otherLanguages}</legend>
        <div className="languages">
          {all
            .filter((language) => language !== main)
            .map((language) => (
              <label key={language}>
                <input
                  type="checkbox"
                  checked={others.includes(language)}
                  onChange={(event) => {
                    const rest = others.filter((one) => one !== language);
                    onChange({
                      languages: [main, ...rest, ...(event.target.checked ? [language] : [])],
                    });
                  }}
                />
                {language}
              </label>
            ))}
        </div>
      </fieldset>
    </div>
  );
}
