import { useRef } from "react";
import type { PointerEvent } from "react";
import { partOf, spotOf } from "@bth/core";
import type { PicturePart, Spot } from "@bth/core";
import { en, pictureUrl } from "@bth/ui";

/** A shorter movement is a click, not a part that someone drew. */
const LEAST_DRAG = 0.03;

interface SpotPickerProps {
  picture: string;
  spot: Spot;
  onSpot: (spot: Spot) => void;
}

/** Chooses the part of a picture that children see first, by dragging or with three sliders. */
export function SpotPicker({ picture, spot, onSpot }: SpotPickerProps) {
  const part = partOf(spot);
  const drag = useRef<{ x: number; y: number; from: PicturePart | null } | null>(null);
  const placeOf = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - left) / width, y: (event.clientY - top) / height };
  };
  const change = (next: Partial<PicturePart>) => onSpot(spotOf({ ...part, ...next }));
  const room = Math.max(1 - part.width, 0.01);

  return (
    <fieldset className="spot">
      <legend>{en.hiddenPart}</legend>
      <div
        className="spot-picture"
        onPointerDown={(event) => {
          const { x, y } = placeOf(event);
          const isInside =
            x >= part.left &&
            x <= part.left + part.width &&
            y >= part.top &&
            y <= part.top + part.width;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x, y, from: isInside ? part : null };
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          const { x, y } = placeOf(event);
          const { x: startX, y: startY, from } = drag.current;
          if (from) {
            change({ left: from.left + x - startX, top: from.top + y - startY });
            return;
          }
          // The part has the shape of the picture, so the longer side counts.
          const width = Math.max(Math.abs(x - startX), Math.abs(y - startY));
          if (width < LEAST_DRAG) return;
          change({
            width,
            left: x < startX ? startX - width : startX,
            top: y < startY ? startY - width : startY,
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <img src={pictureUrl(picture)} alt="" draggable={false} />
        <i
          style={{
            left: `${part.left * 100}%`,
            top: `${part.top * 100}%`,
            width: `${part.width * 100}%`,
            height: `${part.width * 100}%`,
          }}
        />
      </div>
      <small>{en.hiddenPartHint}</small>
      {(
        [
          [en.spotAcross, part.left / room, (at: number) => ({ left: at * room })],
          [en.spotDown, part.top / room, (at: number) => ({ top: at * room })],
        ] as const
      ).map(([label, at, toPart]) => (
        <label key={label}>
          {label}
          <input
            type="range"
            min={0}
            max={100}
            step={2}
            value={Math.round(at * 100)}
            onChange={(event) => change(toPart(Number(event.target.value) / 100))}
          />
        </label>
      ))}
      <label>
        {en.spotSize}
        <input
          type="range"
          min={10}
          max={80}
          step={5}
          value={Math.round(part.width * 100)}
          onChange={(event) => {
            const width = Number(event.target.value) / 100;
            // It grows around its middle, so that what was chosen stays in sight.
            const shift = (part.width - width) / 2;
            change({ width, left: part.left + shift, top: part.top + shift });
          }}
        />
      </label>
    </fieldset>
  );
}
