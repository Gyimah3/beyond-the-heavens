import { useEffect, useRef, useState } from "react";
import { findTheme } from "@bth/core";
import type { BibleInfo, Theme } from "@bth/core";
import type { ChurchProfile, SongSettings } from "@bth/protocol";
import { en, Screen } from "@bth/ui";
import { AddPicture, ThemeButtons } from "./LooksPanel";
import { PlaceFields } from "./PlaceFields";

const steps = ["church", "place", "name", "look"] as const;

interface WelcomeProps {
  settings: SongSettings;
  profiles: ChurchProfile[];
  bibles: BibleInfo[];
  themes: Theme[];
  adding: boolean;
  still: boolean;
  onChange: (part: Partial<SongSettings>) => void;
  onLogo: (file: File) => void;
  onDone: () => void;
}

/** Four short questions, once. Every answer is saved at once and can be changed in Settings. */
export function Welcome(props: WelcomeProps) {
  const { settings, profiles, themes, adding, still, onChange } = props;
  const [position, setPosition] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const step = steps[position]!;
  const isLast = position === steps.length - 1;

  useEffect(() => {
    const first = form.current?.querySelector<HTMLElement>(
      "input[type=radio]:checked, #country, input[type=text], button[aria-pressed=true]",
    );
    first?.focus();
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- each step is another form
  }, [position]);

  // Moving water is a better first sight than a plain colour. The last step shows the real choice.
  const { look } = findTheme(
    themes,
    step === "church" || step === "place" ? "river" : undefined,
    settings.theme,
  );
  return (
    <main className="welcome">
      <form
        ref={form}
        onSubmit={(event) => {
          event.preventDefault();
          if (isLast) props.onDone();
          else setPosition(position + 1);
        }}
      >
        <header>
          <small>{en.step(position + 1, steps.length)}</small>
          <h1>{en.welcomeSteps[step].title}</h1>
          <p>{en.welcomeSteps[step].about}</p>
        </header>

        {step === "church" && (
          <fieldset className="churches">
            <legend className="spoken">{en.church}</legend>
            {profiles.map(({ id, name }) => (
              <label key={id}>
                <input
                  type="radio"
                  name="church"
                  checked={settings.profile === id}
                  onChange={() => onChange({ profile: id })}
                />
                {name}
              </label>
            ))}
          </fieldset>
        )}
        {step === "place" && (
          <PlaceFields {...{ settings, profiles, bibles: props.bibles, onChange }} />
        )}
        {step === "name" && (
          <div className="church-name">
            <label htmlFor="church-name">{en.churchName}</label>
            <input
              id="church-name"
              type="text"
              maxLength={200}
              autoComplete="off"
              value={settings.churchName}
              onChange={(event) => onChange({ churchName: event.target.value })}
            />
            <AddPicture busy={adding} label={en.chooseLogo} accept="image/*" onAdd={props.onLogo} />
          </div>
        )}
        {step === "look" && (
          <div className="thumbnails">
            <ThemeButtons
              themes={themes}
              chosen={settings.theme}
              onChoose={(theme) => onChange({ theme })}
            />
          </div>
        )}

        <div className="actions">
          <button type="button" disabled={position === 0} onClick={() => setPosition(position - 1)}>
            {en.back}
          </button>
          <button type="submit" className="main">
            {isLast ? en.finish : en.continue}
          </button>
        </div>
      </form>

      <figure>
        <div className="frame">
          <Screen
            slide={step === "name" ? null : { id: step, text: en.sample, look }}
            cover={step === "name" ? "logo" : "none"}
            logo={settings.logo}
            still={still}
          />
        </div>
        <figcaption>{en.churchWillSee}</figcaption>
      </figure>
    </main>
  );
}
