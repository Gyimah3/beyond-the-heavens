import { useEffect, useRef } from "react";
import { slideLayouts } from "@bth/core";
import { en } from "@bth/ui";
import { editorWords as say, Item, keysOf, moveInMenu } from "./controls";
import type { EditorActions } from "./HomeTab";
import type { Editor } from "./useEditor";

export interface MenuPlace {
  x: number;
  y: number;
  zone: "canvas" | "slides";
}

interface ContextMenuProps {
  editor: Editor;
  actions: EditorActions;
  place: MenuPlace;
  onClose: () => void;
}

/** What the right mouse button offers, for an object, the empty slide or the list of slides. */
export function ContextMenu({ editor, actions, place, onClose }: ContextMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = menu.current!;
    element.showPopover();
    const { width, height } = element.getBoundingClientRect();
    element.style.left = `${Math.min(place.x, innerWidth - width - 8)}px`;
    element.style.top = `${Math.min(place.y, innerHeight - height - 8)}px`;
    element.querySelector<HTMLElement>("button:enabled")?.focus();
  }, [place]);
  const { chosen, state, slide } = editor;
  const run = (what: () => void) => () => {
    menu.current?.hidePopover();
    what();
  };
  const isOnSlides = place.zone === "slides";
  const [first] = chosen;
  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrows help in it
    <div
      ref={menu}
      popover="auto"
      className="menu context-menu"
      onToggle={(event) => event.newState === "closed" && onClose()}
      onKeyDown={moveInMenu}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="menu-body">
        {(isOnSlides || first) && (
          <>
            <Item icon="cut" label={say.cut} keys={keysOf("Ctrl+X")} onPress={run(actions.cut)} />
            <Item
              icon="copy"
              label={say.copy}
              keys={keysOf("Ctrl+C")}
              onPress={run(actions.copy)}
            />
          </>
        )}
        <Item icon="paste" label={say.paste} keys={keysOf("Ctrl+V")} onPress={run(actions.paste)} />
        {isOnSlides && (
          <>
            <Item
              icon="slide"
              label={en.newSlide}
              keys={keysOf("Ctrl+M")}
              onPress={run(() => editor.newSlide(slide?.layout ?? slideLayouts[1]))}
            />
            <Item
              icon="duplicate"
              label={say.duplicateSlide}
              keys={keysOf("Ctrl+D")}
              onPress={run(editor.duplicateSlides)}
            />
            <Item icon="bin" label={en.deleteSlide} onPress={run(editor.removeSlides)} />
            <Item
              icon="hide"
              label={say.hideSlide}
              on={slide?.hidden === true}
              onPress={run(editor.toggleHidden)}
            />
          </>
        )}
        {!isOnSlides && first && (
          <>
            <Item
              icon="duplicate"
              label={say.duplicate}
              keys={keysOf("Ctrl+D")}
              onPress={run(editor.duplicate)}
            />
            <Item icon="bin" label={en.delete} onPress={run(editor.remove)} />
            <hr />
            {first.kind === "picture" && (
              <Item
                icon="picture"
                label={first.picture ? say.changePicture : say.choosePicture}
                onPress={run(() => actions.askPicture(first.id))}
              />
            )}
            <Item
              icon="front"
              label={say.orders.front}
              onPress={run(() => editor.order("front"))}
            />
            <Item icon="back" label={say.orders.back} onPress={run(() => editor.order("back"))} />
            <Item
              icon="group"
              label={say.group}
              keys={keysOf("Ctrl+G")}
              disabled={state.objects.length < 2}
              onPress={run(editor.group)}
            />
            <Item
              label={say.ungroup}
              disabled={!chosen.some(({ group }) => group !== undefined)}
              onPress={run(editor.ungroup)}
            />
          </>
        )}
      </div>
    </div>
  );
}
