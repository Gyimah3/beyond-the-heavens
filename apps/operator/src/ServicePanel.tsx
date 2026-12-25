import { useEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { changeItem, itemAfter, moveItem } from "@bth/core";

import type { Service, ServiceContent, ServiceItem } from "@bth/core";
import { en } from "@bth/ui";
import { PartSearch } from "./PartSearch";
import type { PartSearchProps } from "./PartSearch";

interface ServicePanelProps extends Pick<
  PartSearchProps,
  "bridge" | "bible" | "ownHymnal" | "version" | "onProblem"
> {
  service: Service;
  current: string | null;
  /** The part that the church sees. */
  liveItem: string | null;
  /** What the church sees, also when it is not a part of this service. */
  liveTitle: string | null;
  isSaved: boolean;
  onChange: (how: (service: Service) => Service) => void;
  onAddPart: (label: string) => void;
  onOpen: (item: ServiceItem) => void;
  onFill: (item: ServiceItem, content: ServiceContent) => void;
  /** The part that goes to the church as soon as it is open. */
  onGoLive: (item: ServiceItem) => void;
  onEmpty: (item: ServiceItem) => void;
  onRemove: (item: ServiceItem) => void;
  onAll: () => void;
}

export const partName = ({ label, content }: ServiceItem) =>
  label.trim() || content?.title || en.unnamedPart;

/** A second click counts as a double click within this time and distance. */
const DOUBLE_TIME = 500;
const DOUBLE_DISTANCE = 6;

/** The order of one service. Clicking a part opens it in the Preview, and nowhere else. */
export function ServicePanel(props: ServicePanelProps) {
  const { service, current, liveItem, onChange, onOpen } = props;
  const { bridge, bible, version, onProblem } = props;
  const [added, setAdded] = useState("");
  /** The empty part that was clicked. Its search box gets the keys. */
  const [clicked, setClicked] = useState({ part: "", times: 0 });
  /** The part that has its other tools open. */
  const [tools, setTools] = useState<string | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const next = itemAfter(service, current);
  const live = service.items.find(({ id }) => id === liveItem);
  /** The part that opens makes the list move, so the second click can land on something else. */
  const first = useRef<{ item: ServiceItem; at: number; x: number; y: number } | null>(null);
  const isSecondClick = ({ clientX, clientY, detail }: MouseEvent) => {
    const { at, x, y } = first.current ?? { at: -Infinity, x: 0, y: 0 };
    if (detail === 0 || performance.now() - at > DOUBLE_TIME) return false;
    return Math.hypot(clientX - x, clientY - y) < DOUBLE_DISTANCE;
  };

  // The list can be longer than its place.
  useEffect(() => {
    if (current)
      list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
  }, [current]);

  return (
    <div className="service">
      <div className="service-name">
        <input
          aria-label={en.serviceName}
          maxLength={200}
          value={service.name}
          onChange={(event) => {
            const name = event.target.value;
            onChange((before) => ({ ...before, name }));
          }}
        />
        <button type="button" title={en.allServicesHint} onClick={props.onAll}>
          {en.allServices}
        </button>
      </div>
      <div className="order">
        {service.items.length === 0 && <p>{en.noParts}</p>}
        {!current && service.items.length > 0 && service.items.every(({ content }) => !content) && (
          <p>{en.fillParts}</p>
        )}
        <ol
          ref={list}
          aria-label={en.orderOfService}
          onClickCapture={(event) => {
            if (!first.current || !isSecondClick(event)) return;
            event.preventDefault();
            event.stopPropagation();
            const { item } = first.current;
            first.current = null;
            if (item.content) props.onGoLive(item);
            else setClicked(({ times }) => ({ part: item.id, times: times + 1 }));
          }}
        >
          {service.items.map((item, position) => (
            // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- only a place to drop; Move up and Move down do the same
            <li
              key={item.id}
              data-live={item.id === liveItem}
              data-over={over === item.id && dragged !== item.id}
              onDragOver={(event) => {
                if (!dragged) return;
                event.preventDefault();
                setOver(item.id);
              }}
              onDrop={(event) => {
                if (!dragged) return;
                event.preventDefault();
                onChange((before) => moveItem(before, dragged, position));
              }}
            >
              <button
                type="button"
                className="part"
                draggable
                aria-pressed={item.id === current}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  setDragged(item.id);
                }}
                onDragEnd={() => {
                  setDragged(null);
                  setOver(null);
                }}
                onClick={({ clientX: x, clientY: y }) => {
                  first.current = { item, at: performance.now(), x, y };
                  if (!item.content) {
                    setClicked(({ times }) => ({ part: item.id, times: times + 1 }));
                  }
                  onOpen(item);
                }}
              >
                <b>{partName(item)}</b>
                {item.label.trim() !== "" && item.content && <span>{item.content.title}</span>}
                {item.needs && !item.content && <em>{en.needs[item.needs]}</em>}
                {item.id === liveItem && <small>{en.live}</small>}
              </button>
              {item.id === current && (
                <div className="part-ask">
                  <strong aria-hidden="true">{en.whatChurchSees}</strong>
                  <button
                    type="button"
                    aria-label={en.moreFor(partName(item))}
                    title={en.moreFor(partName(item))}
                    aria-expanded={tools === item.id}
                    onClick={() => setTools(tools === item.id ? null : item.id)}
                  >
                    ⋯
                  </button>
                </div>
              )}
              {item.id === current && (
                <PartSearch
                  key={item.id}
                  {...{ bridge, bible, version, onProblem }}
                  ownHymnal={props.ownHymnal}
                  name={partName(item)}
                  isFilled={item.content !== null}
                  message={item.content?.kind === "text" ? item.content.text : null}
                  clicks={clicked.part === item.id ? clicked.times : 0}
                  onChoose={(content) => {
                    setClicked({ part: "", times: 0 });
                    props.onFill(item, content);
                  }}
                />
              )}
              {item.id === current && tools === item.id && (
                <div className="part-tools">
                  <input
                    aria-label={en.partName}
                    placeholder={partName(item)}
                    maxLength={200}
                    value={item.label}
                    onChange={(event) => {
                      const label = event.target.value;
                      onChange((before) => changeItem(before, item.id, { label }));
                    }}
                  />
                  <button
                    type="button"
                    disabled={position === 0}
                    onClick={() => onChange((before) => moveItem(before, item.id, position - 1))}
                  >
                    {en.moveUp}
                  </button>
                  <button
                    type="button"
                    disabled={position === service.items.length - 1}
                    onClick={() => onChange((before) => moveItem(before, item.id, position + 1))}
                  >
                    {en.moveDown}
                  </button>
                  {item.content && item.label.trim() !== "" && (
                    <button
                      type="button"
                      title={en.emptyPartHint}
                      onClick={() => props.onEmpty(item)}
                    >
                      {en.emptyPart}
                    </button>
                  )}
                  <button
                    type="button"
                    title={en.removePartHint}
                    onClick={() => props.onRemove(item)}
                  >
                    {en.removePart}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (added.trim() === "") return;
            props.onAddPart(added.trim());
            setAdded("");
          }}
        >
          <input
            aria-label={en.addPart}
            placeholder={en.addPartHint}
            maxLength={200}
            value={added}
            onChange={(event) => setAdded(event.target.value)}
          />
        </form>
      </div>
      <dl className="now-next" data-testid="now">
        <div data-live={props.liveTitle !== null}>
          <dt>{en.now}</dt>
          <dd>
            {live && <b>{partName(live)}</b>} {props.liveTitle ?? en.nothingLive}
          </dd>
        </div>
        <div>
          <dt>{en.nextUp}</dt>
          <dd>{next ? partName(next) : en.lastPart}</dd>
        </div>
      </dl>
      <div className="service-end">
        <button
          type="button"
          title={en.nextPartHint}
          disabled={!next}
          onClick={() => next && onOpen(next)}
        >
          {en.nextPart}
          <kbd aria-hidden="true">N</kbd>
        </button>
        <output>{props.isSaved ? en.saved : en.saving}</output>
      </div>
    </div>
  );
}
