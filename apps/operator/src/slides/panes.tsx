import { changeObjects, plainText, slotsOf } from "@bth/core";
import type { PresentationSlide, SlideObject } from "@bth/core";
import { moveBuild, setEffect, setFlag } from "./builds";
import { editorWords as say, keepFocus, Tool } from "./controls";
import { Icon } from "./icons";
import type { Editor } from "./useEditor";

/** What a person would call it: its name, its words, or what kind of thing it is. */
export function objectName(object: SlideObject, slide: PresentationSlide): string {
  if (object.name) return object.name;
  const words = object.kind === "box" ? plainText(object.words).replace(/\s+/g, " ").trim() : "";
  if (words) return words.slice(0, 60);
  if (object.kind === "picture" && object.about) return object.about;
  const slot = object.slot === undefined ? undefined : slotsOf(slide.layout)[object.slot];
  if (slot) return say.slotNames[slot.kind];
  if (object.kind !== "box") return say.kinds[object.kind];
  return object.fill || object.stroke ? say.shapeNames[object.shape] : say.textBox;
}

interface PaneProps {
  editor: Editor;
  onClose: () => void;
}

export function ObjectsPane({ editor, onClose }: PaneProps) {
  const { slide, state } = editor;
  if (!slide) return null;
  const toggle = ({ id }: SlideObject) =>
    editor.onSlide((one) =>
      changeObjects(one, [id], ({ hidden, ...object }) =>
        hidden ? object : { ...object, hidden: true },
      ),
    );
  return (
    <aside className="pane" aria-label={say.objects}>
      <PaneTitle title={say.objects} onClose={onClose} />
      <p>{say.objectsHint}</p>
      <ul>
        {slide.objects.toReversed().map((object) => {
          const name = objectName(object, slide);
          return (
            <li key={object.id} data-hidden={object.hidden === true}>
              <button
                type="button"
                className="pane-name"
                aria-pressed={state.objects.includes(object.id)}
                disabled={object.hidden}
                onClick={(event) => {
                  const adds = event.shiftKey || event.ctrlKey || event.metaKey;
                  editor.select(adds ? [...state.objects, object.id] : [object.id]);
                }}
              >
                {name}
              </button>
              <button
                type="button"
                className="tool"
                aria-label={object.hidden ? say.showObject(name) : say.hideObject(name)}
                title={object.hidden ? say.show : say.hide}
                onClick={() => toggle(object)}
                {...keepFocus}
              >
                <Icon name={object.hidden ? "eyeOff" : "eye"} />
              </button>
            </li>
          );
        })}
      </ul>
      {slide.objects.length === 0 && <p>{say.nothingOnSlide}</p>}
    </aside>
  );
}

export function StepsPane({ editor, onClose }: PaneProps) {
  const { slide, state } = editor;
  const builds = slide?.builds ?? [];
  if (!slide) return null;
  // Those that come together have one number.
  const stepOf = (index: number) =>
    builds.slice(0, index + 1).filter(({ together }, at) => at === 0 || !together).length;
  return (
    <aside className="pane" aria-label={say.stepsPane}>
      <PaneTitle title={say.stepsPane} onClose={onClose} />
      <p>{builds.length > 0 ? say.stepsHint : say.noSteps}</p>
      <ol>
        {builds.map((build, index) => {
          const object = slide.objects.find(({ id }) => id === build.object);
          if (!object) return null;
          const name = objectName(object, slide);
          return (
            <li key={build.object}>
              <b aria-hidden="true">{build.together && index > 0 ? "+" : stepOf(index)}</b>
              <button
                type="button"
                className="pane-name"
                aria-pressed={state.objects.includes(object.id)}
                onClick={() => editor.select([object.id])}
              >
                {name}
                <small>{say.effects[build.effect]}</small>
              </button>
              <Tool
                icon="up"
                label={say.earlier(name)}
                disabled={index === 0}
                onPress={() => editor.onSlide((one) => moveBuild(one, build.object, -1))}
              />
              <Tool
                icon="down"
                label={say.later(name)}
                disabled={index === builds.length - 1}
                onPress={() => editor.onSlide((one) => moveBuild(one, build.object, 1))}
              />
              <Tool
                icon="close"
                label={say.withoutStep(name)}
                onPress={() => editor.onSlide((one) => setEffect(one, [build.object], null))}
              />
              {index > 0 && (
                <label>
                  <input
                    type="checkbox"
                    checked={build.together === true}
                    onChange={(event) =>
                      editor.onSlide((one) =>
                        setFlag(one, [build.object], "together", event.target.checked),
                      )
                    }
                  />
                  {say.withPrevious}
                </label>
              )}
            </li>
          );
        })}
      </ol>
    </aside>
  );
}

function PaneTitle({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="pane-title">
      <h2>{title}</h2>
      <Tool icon="close" label={say.closePane} onPress={onClose} />
    </div>
  );
}
