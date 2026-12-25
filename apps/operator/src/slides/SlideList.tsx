/* eslint-disable jsx-a11y/prefer-tag-over-role, jsx-a11y/no-noninteractive-element-to-interactive-role --
   a list of pictures that can be marked together and dragged has no element of its own in HTML */
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { backgroundOf, drawPage, slideName } from "@bth/core";
import type { Design, PresentationSlide, Size, SlideObject } from "@bth/core";
import { PageScreen } from "@bth/ui";
import { editorWords as say } from "./controls";
import { Icon } from "./icons";
import type { Editor } from "./useEditor";

interface SlideListProps {
  editor: Editor;
  /** The slide that the church sees now. */
  liveSlide: string | undefined;
  onMenu: (at: { x: number; y: number }) => void;
}

interface Dragging {
  startY: number;
  /** The slides come before this one. Null until the mouse has moved. */
  to: number | null;
}

/** What a template asks for, so that its slides can be told apart before anyone wrote on them. */
const hintOf = ({ prompt }: SlideObject) => prompt;

export function SlideList({ editor, liveSlide, onMenu }: SlideListProps) {
  const { state, doc, design, size } = editor;
  const list = useRef<HTMLOListElement>(null);
  const [dragging, setDragging] = useState<Dragging | null>(null);
  /** A click on one of several slides chooses only that one, but only when it was not a drag. */
  const alone = useRef<string | null>(null);

  useLayoutEffect(() => {
    list.current
      ?.querySelector(`[data-slide="${CSS.escape(state.slide)}"]`)
      ?.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- when another slide is on the canvas
  }, [state.slide, doc.slides]);

  const down = (event: React.PointerEvent) => {
    const id = (event.target as Element).closest<HTMLElement>("[data-slide]")?.dataset["slide"];
    if (!id) return;
    event.preventDefault();
    list.current!.focus({ preventScroll: true });
    if (event.button === 2) {
      if (!state.slides.includes(id)) editor.goTo(id);
      return;
    }
    if (event.button !== 0) return;
    alone.current = null;
    if (event.shiftKey) editor.goTo(id, "range");
    else if (event.ctrlKey || event.metaKey) editor.goTo(id, "add");
    else if (state.slides.includes(id) && state.slides.length > 1) alone.current = id;
    else editor.goTo(id);
    list.current!.setPointerCapture(event.pointerId);
    setDragging({ startY: event.clientY, to: null });
  };
  const move = (event: React.PointerEvent) => {
    if (!dragging || (dragging.to === null && Math.abs(event.clientY - dragging.startY) < 6))
      return;
    const box = list.current!.getBoundingClientRect();
    if (event.clientY < box.top + 30) list.current!.scrollTop -= 14;
    if (event.clientY > box.bottom - 30) list.current!.scrollTop += 14;
    const items = [...list.current!.querySelectorAll("[data-slide]")];
    const at = items.findIndex((item) => {
      const { top, height } = item.getBoundingClientRect();
      return event.clientY < top + height / 2;
    });
    setDragging({ ...dragging, to: at === -1 ? items.length : at });
  };
  const up = () => {
    if (!dragging) return;
    if (dragging.to !== null) editor.moveSlides(dragging.to);
    else if (alone.current) editor.goTo(alone.current);
    setDragging(null);
  };

  const position = doc.slides.findIndex(({ id }) => id === state.slide);
  return (
    <ol
      ref={list}
      className="slide-list"
      role="listbox"
      aria-label={say.slideList}
      aria-multiselectable="true"
      aria-activedescendant={position >= 0 ? `slide-${position}` : undefined}
      tabIndex={0}
      data-dragging={dragging?.to != null}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDragging(null)}
      onContextMenu={(event) => {
        event.preventDefault();
        onMenu({ x: event.clientX, y: event.clientY });
      }}
    >
      {doc.slides.map((slide, index) => {
        const isChosen = state.slides.includes(slide.id);
        const isLive = slide.id === liveSlide;
        return (
          <li
            key={slide.id}
            id={`slide-${index}`}
            role="option"
            aria-selected={isChosen}
            data-slide={slide.id}
            data-current={slide.id === state.slide}
            data-hidden={slide.hidden === true}
            data-live={isLive}
            data-drop={
              dragging?.to === index
                ? "before"
                : dragging?.to === doc.slides.length && index === doc.slides.length - 1
                  ? "after"
                  : undefined
            }
          >
            <span className="slide-number" aria-hidden="true">
              {index + 1}
              {(slide.transition?.kind ?? "none") !== "none" && <Icon name="star" />}
            </span>
            <i className="spoken">
              {say.slideLabel(index + 1, slideName(slide), {
                hidden: slide.hidden === true,
                live: isLive,
              })}
            </i>
            <Thumbnail {...{ slide, design, size }} />
          </li>
        );
      })}
    </ol>
  );
}

interface ThumbnailProps {
  slide: PresentationSlide;
  design: Design;
  size: Size;
}

/** Drawn when it comes into sight, so that a long presentation opens at once. */
export const Thumbnail = memo(({ slide, design, size }: ThumbnailProps) => {
  const place = useRef<HTMLSpanElement>(null);
  const [isNear, setIsNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => setIsNear(entries.some(({ isIntersecting }) => isIntersecting)),
      { rootMargin: "300px" },
    );
    observer.observe(place.current!);
    return () => observer.disconnect();
  }, []);
  const page = useMemo(
    () => (isNear ? drawPage(slide, design, size, { prompt: hintOf }) : null),
    [isNear, slide, design, size],
  );
  return (
    <span
      ref={place}
      className="slide-picture-small"
      aria-hidden="true"
      style={{ aspectRatio: `${size.width} / ${size.height}` }}
    >
      {page && <PageScreen still look={backgroundOf(slide, design)} page={page} />}
    </span>
  );
});
