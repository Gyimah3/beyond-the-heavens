import { shapes } from "@bth/core";
import type { Fill, LineEnd, SlideObject, Stroke, TextFit } from "@bth/core";
import { editorWords as say, Group, Item, Menu, NumberField, Row, Rows, Tool } from "./controls";
import { ColorMenu } from "./ColorMenu";
import { ArrangeMenu, FillMenu, OutlineMenu } from "./HomeTab";
import type { TabProps } from "./HomeTab";
import { ShapeIcon } from "./icons";
import type { TableChange } from "./insert";
import type { Editor } from "./useEditor";

type Kind = SlideObject["kind"];

/** The tab that fits what is selected. Null when there is nothing to change about it. */
export function kindOf({ chosen }: Editor): Kind | null {
  const kinds = new Set(chosen.map(({ kind }) => kind));
  if (kinds.size === 0) return null;
  return kinds.size === 1 ? [...kinds][0]! : "box";
}

export function FormatTab(props: TabProps) {
  const { editor, actions } = props;
  const kind = kindOf(editor);
  const [first] = editor.chosen;
  if (!first) return null;
  return (
    <>
      {kind === "table" && first.kind === "table" && <TableTools editor={editor} table={first} />}
      {kind === "picture" && first.kind === "picture" && (
        <PictureTools {...props} picture={first} />
      )}
      {kind === "box" && <ShapeTools editor={editor} first={first} />}
      {kind !== "table" && (
        <Group label={say.outline}>
          <OutlineTools editor={editor} first={first} />
        </Group>
      )}
      <Group label={say.groups.arrange}>
        <Rows>
          <ArrangeMenu {...{ editor, actions }} />
          <Tool
            named
            icon="list"
            label={say.objects}
            on={actions.pane === "objects"}
            onPress={() => actions.togglePane("objects")}
          />
        </Rows>
      </Group>
      <Group label={say.groups.size}>
        <SizeFields editor={editor} />
      </Group>
    </>
  );
}

function ShapeTools({ editor, first }: { editor: Editor; first: SlideObject }) {
  const box = first.kind === "box" ? first : null;
  const { fill } = box ?? {};
  const setFill = (part: Partial<Fill>) =>
    editor.onChosen((object) =>
      object.kind === "box" && object.fill
        ? { ...object, fill: { ...object.fill, ...part } }
        : object,
    );
  return (
    <>
      <Group label={say.groups.shape}>
        <Menu
          large
          label={say.changeShape}
          className="shapes"
          face={<ShapeIcon shape={box?.shape ?? "rounded"} />}
        >
          {(close) =>
            shapes.map((shape) => (
              <button
                key={shape}
                type="button"
                className="shape"
                aria-label={say.shapeNames[shape]}
                title={say.shapeNames[shape]}
                aria-pressed={box?.shape === shape}
                onClick={() => {
                  editor.set({ shape, path: undefined });
                  close();
                }}
              >
                <ShapeIcon shape={shape} />
              </button>
            ))
          }
        </Menu>
      </Group>
      <Group label={say.fill}>
        <Rows>
          <FillMenu editor={editor} disabled={false} />
          <ColorMenu
            named
            icon="background"
            label={say.gradient}
            colors={editor.design.colors}
            value={fill?.to}
            none={say.noGradient}
            disabled={!fill}
            onChange={(to) =>
              to
                ? setFill({ to, angle: fill?.angle ?? 90 })
                : fill && editor.set({ fill: { color: fill.color, opacity: fill.opacity ?? 100 } })
            }
          />
        </Rows>
        <Rows>
          <Row>
            <NumberField
              label={say.opacity}
              unit="%"
              step={10}
              value={fill ? (fill.opacity ?? 100) : null}
              least={0}
              most={100}
              onChange={(opacity) => setFill({ opacity })}
            />
          </Row>
          <Tool
            named
            icon="shadow"
            label={say.shadow}
            on={box?.shadow === true}
            onPress={() => editor.set({ shadow: box?.shadow ? undefined : true })}
          />
        </Rows>
      </Group>
      <Group label={say.groups.words}>
        <Menu large icon="fit" label={say.fitWords}>
          {(close) =>
            (["none", "shrink", "neat"] as TextFit[]).map((fit) => (
              <Item
                key={fit}
                label={say.fits[fit]}
                on={(box?.fit ?? (box?.slot ? "shrink" : "none")) === fit}
                onPress={() => {
                  editor.set({ fit });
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

function PictureTools(props: TabProps & { picture: Extract<SlideObject, { kind: "picture" }> }) {
  const { editor, actions, picture } = props;
  const { fit, focus = { x: 50, y: 50 }, shape = "rectangle", opacity = 100 } = picture;
  return (
    <>
      <Group label={say.groups.picture}>
        <Tool
          large
          icon="picture"
          label={picture.picture ? say.changePicture : say.choosePicture}
          onPress={() => actions.askPicture(picture.id)}
        />
        <Menu large icon="notes" label={say.describePicture} short={say.description}>
          {() => (
            <label className="about-picture">
              <span>{say.describePictureHint}</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={picture.about ?? ""}
                onChange={(event) =>
                  editor.set({ about: event.target.value || undefined }, "about")
                }
              />
            </label>
          )}
        </Menu>
      </Group>
      <Group label={say.groups.crop}>
        <Rows>
          {(["cover", "contain"] as const).map((one) => (
            <Tool
              key={one}
              named
              icon={one === "cover" ? "crop" : "fit"}
              label={say.pictureFits[one]}
              on={fit === one}
              onPress={() => editor.set({ fit: one, crop: undefined })}
            />
          ))}
        </Rows>
        <Rows>
          <Menu named icon="middle" label={say.keepInSight} disabled={fit !== "cover"}>
            {() => (
              <div className="focus-grid">
                {[0, 50, 100].flatMap((y) =>
                  [0, 50, 100].map((x) => (
                    <button
                      key={`${x} ${y}`}
                      type="button"
                      aria-label={say.focusName(x, y)}
                      title={say.focusName(x, y)}
                      aria-pressed={focus.x === x && focus.y === y}
                      onClick={() => editor.set({ focus: { x, y } })}
                    />
                  )),
                )}
              </div>
            )}
          </Menu>
          <Menu named label={say.cropToShape} className="shapes" face={<ShapeIcon shape={shape} />}>
            {(close) =>
              shapes.map((one) => (
                <button
                  key={one}
                  type="button"
                  className="shape"
                  aria-label={say.shapeNames[one]}
                  title={say.shapeNames[one]}
                  aria-pressed={shape === one}
                  onClick={() => {
                    editor.set({ shape: one === "rectangle" ? undefined : one, path: undefined });
                    close();
                  }}
                >
                  <ShapeIcon shape={one} />
                </button>
              ))
            }
          </Menu>
        </Rows>
      </Group>
      <Group label={say.groups.look}>
        <Rows>
          <Row>
            <NumberField
              label={say.opacity}
              unit="%"
              step={10}
              value={opacity}
              least={5}
              most={100}
              onChange={(next) => editor.set({ opacity: next === 100 ? undefined : next })}
            />
          </Row>
          <Tool
            named
            icon="shadow"
            label={say.shadow}
            on={picture.shadow === true}
            onPress={() => editor.set({ shadow: picture.shadow ? undefined : true })}
          />
        </Rows>
      </Group>
    </>
  );
}

const widths = [1, 2, 3, 4, 6, 8, 12];

function OutlineTools({ editor, first }: { editor: Editor; first: SlideObject }) {
  const stroke: Stroke | undefined = first.kind === "table" ? undefined : first.stroke;
  const line = first.kind === "line" ? first : null;
  return (
    <>
      <Rows>
        <OutlineMenu editor={editor} disabled={false} />
        <Menu named icon="line" label={say.lineStyle}>
          {(close) => (
            <>
              <h3>{say.thickness}</h3>
              {widths.map((width) => (
                <Item
                  key={width}
                  label={say.points(width)}
                  on={stroke?.width === width}
                  onPress={() => {
                    editor.outline({ width });
                    close();
                  }}
                >
                  <i className="line-sample" style={{ height: width }} />
                </Item>
              ))}
              <h3>{say.dashes}</h3>
              {([undefined, "dash", "dot"] as const).map((dash) => (
                <Item
                  key={`${dash}`}
                  label={say.dashNames[dash ?? "solid"]}
                  on={stroke !== undefined && stroke.dash === dash}
                  onPress={() => {
                    editor.outline({ dash } as Partial<Stroke>);
                    close();
                  }}
                />
              ))}
            </>
          )}
        </Menu>
      </Rows>
      {line && (
        <Rows>
          {(["start", "end"] as const).map((side) => (
            <Menu
              key={side}
              named
              icon={side === "end" ? "arrow" : "line"}
              label={say.lineEnds[side]}
            >
              {(close) =>
                (["none", "arrow", "dot"] as LineEnd[]).map((end) => (
                  <Item
                    key={end}
                    label={say.endNames[end]}
                    on={(line[side] ?? "none") === end}
                    onPress={() => {
                      editor.set({ [side]: end === "none" ? undefined : end });
                      close();
                    }}
                  />
                ))
              }
            </Menu>
          ))}
        </Rows>
      )}
    </>
  );
}

function SizeFields({ editor }: { editor: Editor }) {
  const { state, places } = editor;
  const [id] = state.objects;
  const placed = state.objects.length === 1 && id ? places.get(id) : undefined;
  const set = (part: Partial<NonNullable<typeof placed>["frame"]>) => {
    if (placed && id) {
      editor.putPlaces(new Map([[id, { ...placed, frame: { ...placed.frame, ...part } }]]), "size");
    }
  };
  const field = (name: "x" | "y" | "width" | "height", least: number) => (
    <NumberField
      label={say.sizeNames[name]}
      value={placed?.frame[name] ?? null}
      least={least}
      most={4000}
      onChange={(value) => set({ [name]: value })}
    />
  );
  return (
    <>
      <Rows>
        <Row>{field("width", 1)}</Row>
        <Row>{field("height", 1)}</Row>
      </Rows>
      <Rows>
        <Row>{field("x", -4000)}</Row>
        <Row>{field("y", -4000)}</Row>
      </Rows>
      <Rows>
        <Row>
          <NumberField
            label={say.rotation}
            unit="°"
            step={15}
            value={placed?.rotation ?? null}
            least={-360}
            most={360}
            onChange={(degrees) => placed && editor.turnBy(degrees - placed.rotation)}
          />
        </Row>
      </Rows>
    </>
  );
}

function TableTools({
  editor,
  table,
}: {
  editor: Editor;
  table: Extract<SlideObject, { kind: "table" }>;
}) {
  const cell = editor.state.typing?.cell ?? [table.rows.length - 1, table.columns.length - 1];
  const change = (how: TableChange) => () => editor.changeTable(cell as [number, number], how);
  const make = (how: TableChange) => (
    <Tool key={how} named label={say.tableChanges[how]} onPress={change(how)} />
  );
  return (
    <>
      <Group label={say.groups.rows}>
        <Rows>
          {make("rowAbove")}
          {make("rowBelow")}
        </Rows>
        <Rows>
          {make("columnLeft")}
          {make("columnRight")}
        </Rows>
        <Rows>
          {make("deleteRow")}
          {make("deleteColumn")}
        </Rows>
      </Group>
      <Group label={say.groups.look}>
        <Rows>
          <Tool
            named
            icon="table"
            label={say.headerRow}
            on={table.header === true}
            onPress={() => editor.set({ header: table.header ? undefined : true })}
          />
          <Tool
            named
            icon="list"
            label={say.bands}
            on={table.bands === true}
            onPress={() => editor.set({ bands: table.bands ? undefined : true })}
          />
        </Rows>
        <Rows>
          <FillMenu editor={editor} disabled={false} />
        </Rows>
      </Group>
    </>
  );
}
