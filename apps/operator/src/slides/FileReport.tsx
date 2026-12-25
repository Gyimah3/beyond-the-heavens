import { useEffect, useRef } from "react";
import type { Missing } from "@bth/core";
import { en } from "@bth/ui/en";

const say = en.slideEditor.file;

/** Tells plainly what a file had that we could not take over. */
export function FileReport({ missing, onClose }: { missing: Missing[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} className="report" aria-labelledby="report-title" onClose={onClose}>
      <h2 id="report-title">{say.opened}</h2>
      <p>{say.openedBut}</p>
      <ul>
        {missing.map(({ what, slides }) => (
          <li key={what}>
            {say.missing[what]}
            {slides.length > 0 && <small>{say.onSlides(slides)}</small>}
          </li>
        ))}
      </ul>
      <p>{say.unchanged}</p>
      <footer>
        <button type="button" className="go" onClick={() => dialog.current?.close()}>
          {say.fine}
        </button>
      </footer>
    </dialog>
  );
}
