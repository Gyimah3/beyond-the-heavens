import { useEffect, useRef, useState } from "react";
import type { ServiceSummary, ServiceTemplate } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { en } from "@bth/ui";

interface ServiceListProps {
  bridge: OperatorBridge;
  templates: ServiceTemplate[];
  /** Changes when a service was deleted or came back. */
  version: number;
  onStart: (template: Pick<ServiceTemplate, "name" | "parts">) => void;
  onOpen: (id: string) => void;
  onCopy: (id: string) => void;
  onDelete: (service: ServiceSummary) => void;
  onProblem: () => void;
}

/** Where a service begins: from the church's usual order, or from an earlier week. */
export function ServiceList(props: ServiceListProps) {
  const { bridge, templates, version, onStart, onProblem } = props;
  const [all, setAll] = useState<ServiceSummary[]>([]);
  // A look at a blank service leaves an empty one behind. It is kept, but nobody needs to see it.
  const saved = all.filter(
    ({ name, parts }) => parts > 0 || !["", en.newService].includes(name.trim()),
  );
  const reportProblem = useRef(onProblem);
  useEffect(() => {
    reportProblem.current = onProblem;
  });
  useEffect(() => {
    bridge.getServices().then(setAll, () => reportProblem.current());
    // eslint-disable-next-line react/exhaustive-effect-dependencies -- a new version means another list
  }, [bridge, version]);

  return (
    <div className="service-list">
      <h2>{en.startService}</h2>
      <div className="templates">
        {templates.map((template) => (
          <button key={template.id} type="button" onClick={() => onStart(template)}>
            {template.name}
          </button>
        ))}
        <button type="button" onClick={() => onStart({ name: en.newService, parts: [] })}>
          {en.blankService}
        </button>
      </div>
      {saved.length > 0 && (
        <>
          <h2>{en.savedServices}</h2>
          <ul aria-label={en.savedServices}>
            {saved.map((service) => {
              const name = service.name.trim() || en.newService;
              return (
                <li key={service.id}>
                  <button type="button" className="open" onClick={() => props.onOpen(service.id)}>
                    <b>{name}</b>
                    <small>{en.aboutService(service.parts, new Date(service.changedAt))}</small>
                  </button>
                  <button
                    type="button"
                    aria-label={en.copyService(name)}
                    onClick={() => props.onCopy(service.id)}
                  >
                    {en.copy}
                  </button>
                  <button
                    type="button"
                    aria-label={en.deleteService(name)}
                    onClick={() => props.onDelete(service)}
                  >
                    {en.delete}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
