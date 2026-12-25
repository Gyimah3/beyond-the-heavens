import { useState } from "react";
import { anchors, backgroundOf, drawPage, newSlide, shapes, slideLayouts } from "@bth/core";
import type { SlideLayout } from "@bth/core";
import { en, fontFamily, PageScreen } from "@bth/ui";
import { localFonts } from "../localFonts";
import { ColorMenu } from "./ColorMenu";
import { letterSizes } from "./commands";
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
import { Icon, ShapeIcon } from "./icons";
import type { Drawing } from "./insert";
import { BackgroundMenu, DesignMenu } from "./Look";
import type { Look } from "./Look";
import type { SelectionStyle } from "./selectionStyle";
import { promptFor } from "./useEditor";
import type { Editor } from "./useEditor";

export interface TabProps {
  editor: Editor;
  style: SelectionStyle;
  actions: EditorActions;
}

/** What the tools can ask of the editor around them. */
export interface EditorActions {
  copy: () => void;
  cut: () => void;
  paste: () => void;
  canPaste: boolean;
  draw: (drawing: Drawing) => void;
  drawing: Drawing | null;
  askPicture: (object?: string) => void;
  /** A picture from a file, behind everything on the chosen slides. */
  askBackground: () => void;
  askPictures: () => void;
  togglePane: (pane: Pane) => void;
  pane: Pane | null;
}
export type Pane = "objects" | "steps";

export function HomeTab({ editor, style, actions, look }: TabProps & { look: Look }) {
  const { state, slide } = editor;
  const hasObjects = state.objects.length > 0;
  return (
    <>
      <Group label={say.groups.clipboard} side="keys">
        <Tool
          large
          icon="paste"
          label={say.paste}
          keys={keysOf("Ctrl+V")}
          disabled={!actions.canPaste}
          onPress={actions.paste}
        />
        <Rows>
          <Tool icon="cut" label={say.cut} keys={keysOf("Ctrl+X")} onPress={actions.cut} />
          <Tool icon="copy" label={say.copy} keys={keysOf("Ctrl+C")} onPress={actions.copy} />
        </Rows>
      </Group>
      <Group label={say.groups.slides}>
        <LayoutMenu
          large
          editor={editor}
          label={en.newSlide}
          icon="slide"
          onChoose={(layout) => editor.newSlide(layout)}
        />
        <Rows>
          <LayoutMenu
            named
            editor={editor}
            label={say.layout}
            icon="layout"
            chosen={slide?.layout}
            onChoose={editor.changeLayout}
          />
          <Tool
            named
            icon="duplicate"
            label={say.duplicateSlide}
            short={say.duplicate}
            onPress={editor.duplicateSlides}
          />
        </Rows>
      </Group>
      <Group label={say.groups.slideLook}>
        <BackgroundMenu {...{ editor, actions, look }} />
        <DesignMenu {...{ editor, look }} />
      </Group>
      <Group label={say.groups.font} hint={hasObjects ? undefined : say.wholeSlide}>
        <LetterTools {...{ editor, style }} />
      </Group>
      <Group label={say.groups.paragraph}>
        <LineTools {...{ editor, style }} />
      </Group>
      <Group label={say.groups.drawing} side="icons">
        <ShapesMenu actions={actions} />
        <Rows>
          <Tool
            named
            icon="textBox"
            label={say.textBox}
            on={actions.drawing?.kind === "text"}
            onPress={() => actions.draw({ kind: "text" })}
          />
          <ArrangeMenu {...{ editor, actions }} />
        </Rows>
        {hasObjects && (
          <Rows>
            <FillMenu editor={editor} />
            <OutlineMenu editor={editor} />
          </Rows>
        )}
      </Group>
    </>
  );
}

interface LayoutMenuProps {
  editor: Editor;
  label: string;
  icon: "slide" | "layout";
  large?: boolean;
  named?: boolean;
  chosen?: SlideLayout | undefined;
  onChoose: (layout: SlideLayout) => void;
}

export function LayoutMenu(props: LayoutMenuProps) {
  const { editor, label, icon, large, named, chosen, onChoose } = props;
  const { design, size } = editor;
  return (
    <Menu
      {...{ label, icon }}
      {...(large && { large })}
      {...(named && { named })}
      className="layouts"
    >
      {(close) =>
        slideLayouts.map((layout) => {
          const sample = newSlide(layout, () => crypto.randomUUID());
          return (
            <button
              key={layout}
              type="button"
              aria-pressed={chosen === layout}
              onClick={() => {
                onChoose(layout);
                close();
              }}
              {...keepFocus}
            >
              <span className="frame" aria-hidden="true">
                <PageScreen
                  still
                  look={backgroundOf(sample, design)}
                  page={drawPage(sample, design, size, { prompt: promptFor })}
                />
              </span>
              {say.layouts[layout]}
            </button>
          );
        })
      }
    </Menu>
  );
}

const ourFonts = ["clear", "serif", "wide"] as const;

export function LetterTools({ editor, style }: Omit<TabProps, "actions">) {
  const [fonts, setFonts] = useState<string[] | null>(null);
  const { font, size, color, bold, italic, underline, strike } = style;
  const off = !style.hasWords;
  const name = font === null ? "" : (en.fontNames[font as "clear"] ?? font);
  return (
    <Rows>
      <Row>
        <Menu
          label={say.fontIs(name || say.several)}
          disabled={off}
          className="fonts"
          face={<span className="font-face">{name || say.several}</span>}
          onOpen={() => {
            if (!fonts) void localFonts().then(setFonts);
          }}
        >
          {(close) => {
            const choose = (next: string) => () => {
              editor.styleLetters({ font: next });
              close();
            };
            return (
              <>
                {ourFonts.map((one) => (
                  <Item key={one} label="" on={font === one} onPress={choose(one)}>
                    <b style={{ fontFamily: fontFamily(one) }}>{en.fontNames[one]}</b>
                  </Item>
                ))}
                {fonts && fonts.length > 0 && <h2>{en.fontsHere}</h2>}
                {fonts?.map((one) => (
                  <Item key={one} label="" on={font === one} onPress={choose(one)}>
                    <b style={{ fontFamily: fontFamily(one) }}>{one}</b>
                  </Item>
                ))}
                {font !== null && editor.doc.slides.length > 1 && (
                  <div className="menu-end">
                    <button
                      type="button"
                      onClick={() => {
                        editor.fontOnAll(font);
                        close();
                      }}
                      {...keepFocus}
                    >
                      {say.fontOnAll}
                    </button>
                  </div>
                )}
              </>
            );
          }}
        </Menu>
        <span className="size-choice" data-off={off}>
          <NumberField
            label={say.letterSize}
            value={size}
            least={1}
            most={400}
            onChange={(next) => editor.styleLetters({ size: next })}
          />
          <Menu label={say.letterSizes} disabled={off} className="sizes" face={<i />}>
            {(close) =>
              letterSizes.map((one) => (
                <Item
                  key={one}
                  label={`${one}`}
                  on={size === one}
                  onPress={() => {
                    editor.styleLetters({ size: one });
                    close();
                  }}
                />
              ))
            }
          </Menu>
        </span>
        <Tool
          icon="larger"
          label={say.larger}
          disabled={off}
          onPress={() => editor.growLetters(1)}
        />
        <Tool
          icon="smaller"
          label={say.smaller}
          disabled={off}
          onPress={() => editor.growLetters(-1)}
        />
      </Row>
      <Row>
        {(
          [
            ["bold", "Ctrl+B", bold],
            ["italic", "Ctrl+I", italic],
            ["underline", "Ctrl+U", underline],
            ["strike", undefined, strike],
          ] as const
        ).map(([key, keys, on]) => (
          <Tool
            key={key}
            label={say[key]}
            keys={keys && keysOf(keys)}
            on={on}
            disabled={off}
            onPress={() => editor.styleLetters({ [key]: !on })}
          >
            <span className="letter" data-style={key}>
              {say.letterOf[key]}
            </span>
          </Tool>
        ))}
        <ColorMenu
          icon="letters"
          label={say.letterColor}
          colors={editor.design.colors}
          value={color}
          none={say.colorOfTheme}
          disabled={off}
          onChange={(next) => editor.styleLetters({ color: next ?? undefined })}
        />
        <Tool
          icon="erase"
          label={say.clearStyle}
          disabled={off}
          onPress={() =>
            editor.styleLetters({
              bold: undefined,
              italic: undefined,
              underline: undefined,
              strike: undefined,
              color: undefined,
              size: undefined,
              font: undefined,
              raised: undefined,
            })
          }
        />
      </Row>
    </Rows>
  );
}

const spacings = [0.8, 0.9, 1, 1.15, 1.3, 1.5, 2];

export function LineTools({ editor, style }: Omit<TabProps, "actions">) {
  const off = !style.hasWords;
  // A whole slide has a title, too, and nobody wants a bullet in front of that.
  const noList = off || editor.state.objects.length === 0;
  const { align, list, spacing } = style;
  const toggle = (kind: "bullet" | "number") => () =>
    editor.styleLines({ list: list === kind ? "none" : kind });
  return (
    <Rows>
      <Row>
        <Tool
          icon="bullets"
          label={say.bullets}
          on={list === "bullet"}
          disabled={noList}
          onPress={toggle("bullet")}
        />
        <Tool
          icon="numbers"
          label={say.numbers}
          on={list === "number"}
          disabled={noList}
          onPress={toggle("number")}
        />
        <Tool
          icon="outdent"
          label={say.outdent}
          keys={keysOf("Shift+Tab")}
          disabled={noList}
          onPress={() => editor.indentLines(-1)}
        />
        <Tool
          icon="indent"
          label={say.indent}
          keys="Tab"
          disabled={noList}
          onPress={() => editor.indentLines(1)}
        />
        <Menu label={say.spacing} icon="spacing" disabled={off}>
          {(close) =>
            spacings.map((one) => (
              <Item
                key={one}
                label={`${one}`}
                on={spacing === one}
                onPress={() => {
                  editor.styleLines({ spacing: one === 1 ? undefined : one });
                  close();
                }}
              />
            ))
          }
        </Menu>
      </Row>
      <Row>
        {(["left", "center", "right", "justify"] as const).map((one) => (
          <Tool
            key={one}
            icon={one}
            label={say.alignText[one]}
            on={align === one}
            disabled={off}
            onPress={() => editor.styleLines({ align: one })}
          />
        ))}
        <Menu label={say.anchor} icon="middle" disabled={noList}>
          {(close) =>
            anchors.map((one) => (
              <Item
                key={one}
                icon={one}
                label={say.anchors[one]}
                on={editor.chosen.some((object) => object.kind === "box" && object.anchor === one)}
                onPress={() => {
                  editor.setAnchor(one);
                  close();
                }}
              />
            ))
          }
        </Menu>
      </Row>
    </Rows>
  );
}

export function ShapesMenu({ actions }: Pick<TabProps, "actions">) {
  return (
    <Menu large icon="shapes" label={say.shapes} className="shapes">
      {(close) => (
        <>
          {shapes.map((shape) => (
            <button
              key={shape}
              type="button"
              className="shape"
              aria-label={say.shapeNames[shape]}
              title={say.shapeNames[shape]}
              onClick={() => {
                actions.draw({ kind: "shape", shape });
                close();
              }}
              {...keepFocus}
            >
              <ShapeIcon shape={shape} />
            </button>
          ))}
          {([false, true] as const).map((arrow) => (
            <button
              key={`${arrow}`}
              type="button"
              className="shape"
              aria-label={arrow ? say.arrow : say.line}
              title={arrow ? say.arrow : say.line}
              onClick={() => {
                actions.draw({ kind: "line", arrow });
                close();
              }}
              {...keepFocus}
            >
              <Icon name={arrow ? "arrow" : "line"} />
            </button>
          ))}
        </>
      )}
    </Menu>
  );
}

export function ArrangeMenu({ editor, actions }: Pick<TabProps, "editor" | "actions">) {
  const { state, chosen } = editor;
  const none = state.objects.length === 0;
  const isGroup = chosen.some((object) => object.group !== undefined);
  return (
    <Menu named icon="arrange" label={say.arrange} className="arrange">
      {(close) => {
        const run = (what: () => void) => () => {
          what();
          close();
        };
        return (
          <>
            <h2>{say.orderObjects}</h2>
            {(
              [
                ["front", "Ctrl+Shift+]"],
                ["forward", "Ctrl+]"],
                ["backward", "Ctrl+["],
                ["back", "Ctrl+Shift+["],
              ] as const
            ).map(([how, keys]) => (
              <Item
                key={how}
                icon={how === "front" || how === "forward" ? "front" : "back"}
                label={say.orders[how]}
                keys={keysOf(keys)}
                disabled={none}
                onPress={run(() => editor.order(how))}
              />
            ))}
            <h2>{say.groupObjects}</h2>
            <Item
              icon="group"
              label={say.group}
              keys={keysOf("Ctrl+G")}
              disabled={chosen.length < 2}
              onPress={run(editor.group)}
            />
            <Item
              label={say.ungroup}
              keys={keysOf("Ctrl+Shift+G")}
              disabled={!isGroup}
              onPress={run(editor.ungroup)}
            />
            <h2>{say.positionObjects}</h2>
            <div className="menu-tools">
              {(["left", "center", "right", "top", "middle", "bottom"] as const).map((how) => (
                <Tool
                  key={how}
                  icon={how}
                  label={say.alignObjects[how]}
                  disabled={none}
                  onPress={run(() => editor.align(how))}
                />
              ))}
            </div>
            {(["x", "y"] as const).map((axis) => (
              <Item
                key={axis}
                label={say.distribute[axis]}
                disabled={chosen.length < 3}
                onPress={run(() => editor.distribute(axis))}
              />
            ))}
            <Item
              icon="rotate"
              label={say.turnRight}
              disabled={none}
              onPress={run(() => editor.turnBy(90))}
            />
            <Item
              icon="list"
              label={say.objects}
              on={actions.pane === "objects"}
              onPress={run(() => actions.togglePane("objects"))}
            />
          </>
        );
      }}
    </Menu>
  );
}

export function FillMenu({ editor }: { editor: Editor }) {
  const [first] = editor.chosen;
  const value = first?.kind === "box" ? first.fill?.color : undefined;
  return (
    <ColorMenu
      named
      icon="fill"
      label={say.fill}
      colors={editor.design.colors}
      value={value}
      none={say.noFill}
      onChange={editor.fill}
    />
  );
}

export function OutlineMenu({ editor }: { editor: Editor }) {
  const [first] = editor.chosen;
  const value = first && first.kind !== "table" ? first.stroke?.color : undefined;
  return (
    <ColorMenu
      named
      icon="outline"
      label={say.outline}
      colors={editor.design.colors}
      value={value}
      none={say.noOutline}
      onChange={(color) => editor.outline(color === null ? null : { color })}
    />
  );
}
