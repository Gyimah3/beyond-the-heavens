import {
  backgroundOf,
  builtInDesigns,
  designOf,
  drawPage,
  newSlide,
  starterPictures,
  wideSize,
} from "@bth/core";
import type { Design, Picture, SlideBackground, Theme } from "@bth/core";
import { en, PageScreen, pictureUrl } from "@bth/ui";
import { ColorChoices } from "./ColorMenu";
import { editorWords as say, Item, keepFocus, Menu } from "./controls";
import type { EditorActions } from "./HomeTab";
import type { Editor } from "./useEditor";

/** What there is to choose from for the look of slides. */
export interface Look {
  themes: Theme[];
  churchTheme: string;
  pictures: Picture[];
}

export function DesignSample({ design, label }: { design: Design; label?: string }) {
  const slide = newSlide("title", () => crypto.randomUUID());
  const words = (text: string) => [{ runs: [{ text }] }];
  slide.objects = slide.objects.map((object, index) => {
    return { ...object, words: words(index === 0 ? (label ?? design.name) : "") } as typeof object;
  });
  return (
    <span className="frame" aria-hidden="true">
      <PageScreen
        still
        look={backgroundOf(slide, design)}
        page={drawPage(slide, design, wideSize)}
      />
    </span>
  );
}

interface DesignChoicesProps {
  editor: Editor;
  look: Look;
  onChosen?: () => void;
}

/** The slides follow at once: those that are there, and those that come later. */
export function DesignChoices({ editor, look, onChosen }: DesignChoicesProps) {
  const { themes, churchTheme } = look;
  const { doc } = editor;
  const { design: own } = doc;
  const church = themes.find(({ id }) => id === churchTheme) ?? themes[0]!;
  const choices = [
    ...(own ? [own] : []),
    { ...designOf(church), id: "" },
    ...builtInDesigns,
    ...themes.filter(({ id }) => id !== church.id).map(designOf),
  ];
  // A design that came with the file wins over the church's look, so that one needs its name.
  const chosen = doc.theme ?? own?.id ?? "";
  const choose = (id: string) =>
    editor.change((before) => {
      const { theme: _old, ...rest } = before.doc;
      const theme = id || (own ? church.id : undefined);
      return { ...before, doc: theme ? { ...rest, theme } : rest };
    });
  return choices.map((one) => {
    const name = one.id === "" ? say.churchLook : one === own ? say.fileDesign : one.name;
    const isChosen = chosen === one.id || (chosen === church.id && one.id === "");
    return (
      <button
        key={one.id}
        type="button"
        className="design"
        aria-label={name}
        title={name}
        aria-pressed={isChosen}
        onClick={() => {
          choose(one.id);
          onChosen?.();
        }}
        {...keepFocus}
      >
        <DesignSample design={one} label={name} />
      </button>
    );
  });
}

export const DesignMenu = ({ editor, look }: { editor: Editor; look: Look }) => (
  <Menu large icon="design" label={say.design} className="designs">
    {(close) => <DesignChoices {...{ editor, look }} onChosen={close} />}
  </Menu>
);

/** Words are light in most designs, so a bright picture is covered a little. */
export const behindWords = ({ id, brightest }: Pick<Picture, "id" | "brightest">) => ({
  color: "back" as const,
  picture: id,
  dim: brightest > 0.2 ? 45 : 15,
});

interface BackgroundMenuProps {
  editor: Editor;
  actions: EditorActions;
  look: Look;
}

/** First for the slide that is there, and with one more press for all of them. */
export function BackgroundMenu({ editor, actions, look }: BackgroundMenuProps) {
  const { design, slide, state } = editor;
  const { pictures } = look;
  const set = (background: SlideBackground | undefined, what?: string) =>
    editor.changeChosenSlides(
      ({ background: _old, ...rest }) => (background ? { ...rest, background } : rest),
      what,
    );
  const now = slide?.background;
  const known = [
    ...pictures,
    ...starterPictures.filter((one) => !pictures.some(({ id }) => id === one.id)),
  ];
  return (
    <Menu large icon="background" label={say.background} className="background-menu">
      {(close) => (
        <>
          <h2>{say.backgroundFor(state.slides.length)}</h2>
          <Item
            icon="close"
            label={say.backgroundOfDesign}
            on={!now}
            onPress={() => set(undefined)}
          />
          <Item
            icon="picture"
            label={say.ownPicture}
            onPress={() => {
              actions.askBackground();
              close();
            }}
          />
          <div className="background-pictures">
            {known
              .filter(({ id }) => !/\.(mp4|webm)$/.test(id))
              .map((picture) => (
                <button
                  key={picture.id}
                  type="button"
                  aria-label={picture.name}
                  title={picture.name}
                  aria-pressed={now?.picture === picture.id}
                  onClick={() => set(behindWords(picture))}
                  {...keepFocus}
                >
                  <img src={pictureUrl(picture.id)} alt="" loading="lazy" />
                </button>
              ))}
          </div>
          {now?.picture && (
            <label className="slider">
              <span>{en.dim}</span>
              <input
                type="range"
                min="0"
                max="90"
                step="5"
                value={now.dim ?? 0}
                onChange={(event) => set({ ...now, dim: Number(event.target.value) }, "dim")}
              />
            </label>
          )}
          <ColorChoices
            colors={design.colors}
            value={now?.picture ? undefined : now?.color}
            onChange={(color) => color && set({ color })}
          />
          <div className="menu-end">
            <button
              type="button"
              disabled={editor.doc.slides.length < 2}
              onClick={() => {
                editor.changeAllSlides(({ background: _old, ...rest }) =>
                  now ? { ...rest, background: now } : rest,
                );
                close();
              }}
              {...keepFocus}
            >
              {say.useOnAll}
            </button>
          </div>
        </>
      )}
    </Menu>
  );
}
