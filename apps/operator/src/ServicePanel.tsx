import { useEffect, useRef, useState } from "react";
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
  isSaved: boolean;
  onChange: (how: (service: Service) => Service) => void;
  onAddPart: (label: string) => void;
  onOpen: (item: ServiceItem) => void;
  onFill: (item: ServiceItem, content: ServiceContent) => void;
  onGoLive: () => void;
  onEmpty: (item: ServiceItem) => void;
  onRemove: (item: ServiceItem) => void;
  onAll: () => void;
}

export const partName = ({ label, content }: ServiceItem) =>
  label.trim() || content?.title || en.unnamedPart;

/** The order of one service. Clicking a part opens it in the Preview, and nowhere else. */
export function ServicePanel(props: ServicePanelProps) {
  const { service, current, liveItem, onChange, onOpen } = props;
  const { bridge, bible, version, onProblem } = props;
  const [added, setAdded] = useState("");
  /** The empty part that was clicked. Its search box gets the keys. */
  const [clicked, setClicked] = useState({ part: "", times: 0 });
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const list = useRef<HTMLOListElement>(null);
  const next = itemAfter(service, current);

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
        <ol ref={list} aria-label={en.orderOfService}>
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
                onClick={() => {
                  if (!item.content) {
                    setClicked(({ times }) => ({ part: item.id, times: times + 1 }));
                  }
                  onOpen(item);
                }}
                onDoubleClick={props.onGoLive}
              >
                <b>{partName(item)}</b>
                {item.label.trim() !== "" && item.content && <span>{item.content.title}</span>}
                {item.id === liveItem && <small>{en.live}</small>}
              </button>
              {item.id === current && (
                <PartSearch
                  key={item.id}
                  {...{ bridge, bible, version, onProblem }}
                  ownHymnal={props.ownHymnal}
                  name={partName(item)}
                  isFilled={item.content !== null}
                  clicks={clicked.part === item.id ? clicked.times : 0}
                  onChoose={(content) => {
                    setClicked({ part: "", times: 0 });
                    props.onFill(item, content);
                  }}
                />
              )}
              {item.id === current && (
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
