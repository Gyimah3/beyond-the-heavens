import { useState } from "react";
import {
  backgroundOf,
  builtInDesigns,
  classicSize,
  designOf,
  drawPage,
  newSlide,
  resizePresentation,
  starterPictures,
  transitions,
  wideSize,
} from "@bth/core";
import type { Design, Picture, SlideBackground, Theme, Transition } from "@bth/core";
import { en, PageScreen, pictureUrl } from "@bth/ui";
import { setEffect, setFlag } from "./builds";
import { ColorChoices } from "./ColorMenu";
import {
  editorWords as say,
  Group,
  Item,
  keepFocus,
  keysOf,
  Menu,
  NumberField,
  Row,
  Rows,
  Tool,
} from "./controls";
import { LayoutMenu, ShapesMenu } from "./HomeTab";
import type { TabProps } from "./HomeTab";
import { TransitionIcon } from "./icons";
import { newTable } from "./insert";

interface FileTabProps {
  onNew: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onDelete: () => void;
}

export function FileTab({ onNew, onOpenFile, onSaveFile, onDelete }: FileTabProps) {
  return (
    <>
      <Group label={say.groups.newOne}>
        <Tool large icon="slide" label={en.newSlides} onPress={onNew} />
      </Group>
      <Group label={say.groups.powerPoint}>
        <Tool large icon="open" label={say.openFile} short={say.open} onPress={onOpenFile} />
        <Tool large icon="save" label={say.saveFile} short={say.saveCopy} onPress={onSaveFile} />
      </Group>
      <Group label={say.groups.presentation}>
        <Tool large icon="bin" label={en.deleteAllSlides} onPress={onDelete} />
      </Group>
    </>
  );
}

const TABLE = { columns: 8, rows: 6 };

export function InsertTab({ editor, actions }: TabProps) {
  const [marked, setMarked] = useState([0, 0]);
  return (
    <>
      <Group label={say.groups.slides}>
        <LayoutMenu
          large
          editor={editor}
          label={en.newSlide}
          icon="slide"
          onChoose={(layout) => editor.newSlide(layout)}
        />
      </Group>
      <Group label={say.groups.words}>
        <Tool
          large
          icon="textBox"
          label={say.textBox}
          on={actions.drawing?.kind === "text"}
          onPress={() => actions.draw({ kind: "text" })}
        />
      </Group>
      <Group label={say.groups.pictures}>
        <Tool
          large
          icon="picture"
          label={say.pictureOrVideo}
          short={say.picture}
          onPress={() => actions.askPicture()}
        />
        <Tool
          large
          icon="pictures"
          label={say.slidesFromPictures}
          short={say.pictureSlides}
          onPress={actions.askPictures}
        />
      </Group>
      <Group label={say.groups.shapes}>
        <ShapesMenu actions={actions} />
      </Group>
      <Group label={say.groups.table}>
        <Menu large icon="table" label={say.table} className="table-menu">
          {(close) => (
            <>
              <output>{marked[0] ? say.tableSize(marked[0], marked[1]!) : say.table}</output>
              <div className="table-grid">
                {Array.from({ length: TABLE.columns * TABLE.rows }, (_, index) => {
                  const column = (index % TABLE.columns) + 1;
                  const row = Math.floor(index / TABLE.columns) + 1;
                  const mark = () => setMarked([column, row]);
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-label={say.tableSize(column, row)}
                      data-marked={column <= marked[0]! && row <= marked[1]!}
                      onMouseEnter={mark}
                      onFocus={mark}
                      onClick={() => {
                        const [id] = editor.add([newTable(column, row, editor.nextId())]);
                        if (id) editor.type(id, [0, 0]);
                        close();
                      }}
                      {...keepFocus}
                    />
                  );
                })}
              </div>
            </>
          )}
        </Menu>
      </Group>
    </>
  );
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

interface DesignTabProps extends TabProps {
  themes: Theme[];
  churchTheme: string;
  pictures: Picture[];
}

export function DesignTab({ editor, themes, churchTheme, pictures }: DesignTabProps) {
  const { doc, design, slide } = editor;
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
  const { size } = editor;
  const isWide = size.width / size.height > 1.6;
  const setBackground = (background: SlideBackground | undefined) =>
    editor.changeChosenSlides(({ background: _old, ...rest }) =>
      background ? { ...rest, background } : rest,
    );
  const now = slide?.background;
  const known = [
    ...pictures,
    ...starterPictures.filter((one) => !pictures.some(({ id }) => id === one.id)),
  ];
  return (
    <>
      <Group label={say.groups.designs}>
        <div className="design-strip">
          {choices.map((one) => {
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
                onClick={() => choose(one.id)}
                {...keepFocus}
              >
                <DesignSample design={one} label={name} />
              </button>
            );
          })}
        </div>
      </Group>
      <Group label={say.groups.customize}>
        <Menu large icon="background" label={say.background} className="background-menu">
          {(close) => (
            <>
              <Item
                icon="close"
                label={say.backgroundOfDesign}
                on={!now}
                onPress={() => {
                  setBackground(undefined);
                  close();
                }}
              />
              <h3>{say.groups.pictures}</h3>
              <div className="background-pictures">
                {known
                  .filter(({ id }) => !/\.(mp4|webm)$/.test(id))
                  .map(({ id, name, brightest }) => (
                    <button
                      key={id}
                      type="button"
                      aria-label={name}
                      title={name}
                      aria-pressed={now?.picture === id}
                      onClick={() =>
                        // Words are light in most designs, so a bright picture is covered a little.
                        setBackground({
                          color: "back",
                          picture: id,
                          dim: brightest > 0.2 ? 45 : 15,
                        })
                      }
                      {...keepFocus}
                    >
                      <img src={pictureUrl(id)} alt="" loading="lazy" />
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
                    onChange={(event) => setBackground({ ...now, dim: Number(event.target.value) })}
                  />
                </label>
              )}
              <ColorChoices
                colors={design.colors}
                value={now?.picture ? undefined : now?.color}
                onChange={(color) => color && setBackground({ color })}
              />
              <div className="menu-end">
                <button
                  type="button"
                  onClick={() => {
                    editor.changeAllSlides(({ background: _old, ...rest }) =>
                      now ? { ...rest, background: now } : rest,
                    );
                    close();
                  }}
                >
                  {say.applyToAll}
                </button>
              </div>
            </>
          )}
        </Menu>
        <Tool
          large
          icon="textBox"
          label={say.drawingsOfDesign}
          short={say.drawings}
          on={slide?.decor !== "none"}
          onPress={() =>
            editor.changeChosenSlides(({ decor, ...rest }) =>
              decor === "none" ? rest : { ...rest, decor: "none" },
            )
          }
        />
        <Menu large icon="size" label={say.slideSize}>
          {(close) =>
            (
              [
                [say.wide, wideSize, isWide],
                [say.classic, classicSize, !isWide],
              ] as const
            ).map(([label, to, on]) => (
              <Item
                key={label}
                label={label}
                on={on}
                onPress={() => {
                  editor.change((before) => ({
                    ...before,
                    doc: resizePresentation(before.doc, to),
                  }));
                  close();
                }}
              />
            ))
          }
        </Menu>
      </Group>
    </>
  );
}

const USUAL_TIME = 0.7;

export function TransitionsTab({ editor, onPlay }: TabProps & { onPlay: () => void }) {
  const { slide, design } = editor;
  const kind = slide?.transition?.kind ?? (design.look.fade ? "fade" : "none");
  const time = slide?.transition?.time ?? USUAL_TIME;
  const set = (transition: Transition) => {
    editor.changeChosenSlides((one) => ({ ...one, transition }));
    if (transition.kind !== "none") onPlay();
  };
  return (
    <>
      <Group label={say.groups.preview}>
        <Tool large icon="play" label={say.previewTransition} short={en.preview} onPress={onPlay} />
      </Group>
      <Group label={say.groups.transition}>
        {transitions.map((one) => (
          <Tool
            key={one}
            large
            label={say.transitions[one]}
            on={kind === one}
            onPress={() => set({ kind: one, time })}
          >
            <TransitionIcon kind={one} />
          </Tool>
        ))}
      </Group>
      <Group label={say.groups.timing}>
        <Rows>
          <Row>
            <NumberField
              label={say.duration}
              value={time}
              least={0.1}
              most={5}
              step={0.1}
              unit="s"
              onChange={(next) =>
                editor.changeChosenSlides((one) => ({
                  ...one,
                  transition: { kind, time: next },
                }))
              }
            />
          </Row>
          <Row>
            <button
              type="button"
              className="tool"
              onClick={() =>
                editor.changeAllSlides((one) => ({ ...one, transition: { kind, time } }))
              }
              {...keepFocus}
            >
              <span>{say.applyToAll}</span>
            </button>
          </Row>
        </Rows>
      </Group>
    </>
  );
}

export function StepsTab({ editor, actions }: TabProps) {
  const { state, slide, chosen } = editor;
  const builds = (slide?.builds ?? []).filter(({ object }) => state.objects.includes(object));
  const effect = builds[0]?.effect ?? null;
  const none = chosen.length === 0;
  const hasPoints = chosen.some((object) => object.kind === "box" && object.words.length > 1);
  const byPoint = builds.length > 0 && builds.every((build) => build.byPoint);
  return (
    <>
      <Group label={say.groups.effect}>
        {([null, "appear", "fade"] as const).map((one) => (
          <Tool
            key={`${one}`}
            large
            icon={one === null ? "close" : one === "fade" ? "shadow" : "star"}
            label={say.effects[one ?? "none"]}
            on={!none && effect === one}
            disabled={none}
            onPress={() => editor.onSlide((before) => setEffect(before, state.objects, one))}
          />
        ))}
      </Group>
      <Group label={say.groups.effectOptions}>
        <Rows>
          {([false, true] as const).map((one) => (
            <Tool
              key={`${one}`}
              named
              icon={one ? "bullets" : "textBox"}
              label={one ? say.pointByPoint : say.allAtOnce}
              on={effect !== null && byPoint === one}
              disabled={effect === null || (one && !hasPoints)}
              onPress={() =>
                editor.onSlide((before) => setFlag(before, state.objects, "byPoint", one))
              }
            />
          ))}
        </Rows>
      </Group>
      <Group label={say.groups.order}>
        <Tool
          large
          icon="list"
          label={say.stepsPane}
          on={actions.pane === "steps"}
          onPress={() => actions.togglePane("steps")}
        />
        {none && <p className="tool-hint">{say.chooseForEffect}</p>}
      </Group>
    </>
  );
}

interface ShowTabProps extends TabProps {
  onPresent: (from: "start" | "here") => void;
}

export function ShowTab({ editor, onPresent }: ShowTabProps) {
  return (
    <>
      <Group label={say.groups.start}>
        <Tool
          large
          icon="play"
          label={say.fromBeginning}
          keys="F5"
          onPress={() => onPresent("start")}
        />
        <Tool
          large
          icon="playHere"
          label={say.fromHere}
          keys={keysOf("Shift+F5")}
          onPress={() => onPresent("here")}
        />
      </Group>
      <Group label={say.groups.setUp}>
        <Tool
          large
          icon="hide"
          label={say.hideSlide}
          on={editor.slide?.hidden === true}
          onPress={editor.toggleHidden}
        />
      </Group>
    </>
  );
}
