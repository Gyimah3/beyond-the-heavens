import { useLayoutEffect, useRef, useState } from "react";
import { isVideo } from "@bth/core";
import type { Lesson } from "@bth/core";
import { en, pictureUrl } from "@bth/ui";
import { addLessonPicture, filesOf, MediaProblem } from "./lessonMedia";
import type { KeepPicture, MediaKind } from "./lessonMedia";
import { AddPicture } from "./LooksPanel";

/** Where a teacher can take pictures from. */
export interface MediaSources {
  /** The lessons that come with the app, for their pictures. */
  ready: Lesson[];
  /** Pictures and videos that the church added before. */
  church: { id: string; name: string }[];
  keep: KeepPicture;
}

const visual: MediaKind[] = ["picture", "gif", "video"];
const still: MediaKind[] = ["picture", "gif"];

/** Adds a file, and says what is wrong when that does not work. */
export function useAddFile(
  sources: MediaSources,
  onAdded: (picture: string) => void,
  onlyStill = false,
) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const kinds = onlyStill ? still : visual;
  const add = async (file: File) => {
    setBusy(true);
    setProblem(null);
    try {
      onAdded(await addLessonPicture(file, kinds, sources.keep));
    } catch (error) {
      setProblem(
        error instanceof MediaProblem ? error.message : en.mediaProblems.damaged(file.name),
      );
    } finally {
      setBusy(false);
    }
  };
  return { busy, problem, add, accept: filesOf(...kinds) };
}

interface MediaPickerProps {
  sources: MediaSources;
  /** A quiz asks about a picture that stands still. */
  onlyStill?: boolean;
  onChoose: (picture: string) => void;
  onClose: () => void;
}

export function MediaPicker({ sources, onlyStill = false, onChoose, onClose }: MediaPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { busy, problem, add, accept } = useAddFile(sources, onChoose, onlyStill);
  // Before it leaves the page, so that the focus goes back to where it was.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  const church = sources.church.filter(({ id }) => !onlyStill || !isVideo(id));

  return (
    <dialog
      ref={dialog}
      className="media-picker"
      aria-labelledby="media-picker-title"
      // Escape closes it too. Only the page may take it away, or React would lose it.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (!dialog.current?.open) onClose();
      }}
      // The keys of the app behind it would change what the class sees.
      onKeyDown={(event) => event.stopPropagation()}
    >
      <header>
        <h2 id="media-picker-title">{onlyStill ? en.choosePicture : en.chooseMedia}</h2>
        <button type="button" className="quiet" onClick={onClose}>
          {en.close}
        </button>
      </header>
      {problem && <p role="alert">{problem}</p>}
      <div className="media-choices">
        <section className="from-computer">
          <AddPicture
            busy={busy}
            label={en.fromComputer}
            accept={accept}
            onAdd={(file) => void add(file)}
          />
          <small>{onlyStill ? en.pictureLimits : en.mediaLimits}</small>
        </section>
        {church.length > 0 && (
          <section>
            <h3>{en.churchPictures}</h3>
            <ul>
              {church.map(({ id, name }) => (
                <Choice key={id} {...{ id, name, onChoose }} />
              ))}
            </ul>
          </section>
        )}
        <section>
          <h3>{en.biblePictures}</h3>
          <small>{en.pictureCredit}</small>
          {sources.ready.map((lesson) => (
            <section key={lesson.id}>
              <h4>{lesson.title}</h4>
              <ul>
                {lesson.pages.map(({ picture }, index) => (
                  <Choice
                    key={picture}
                    id={picture}
                    name={en.biblePicture(lesson.title, index + 1)}
                    onChoose={onChoose}
                  />
                ))}
              </ul>
            </section>
          ))}
        </section>
      </div>
    </dialog>
  );
}

interface ChoiceProps {
  id: string;
  name: string;
  onChoose: (id: string) => void;
}

function Choice({ id, name, onChoose }: ChoiceProps) {
  const [isLost, setIsLost] = useState(false);
  if (isLost) return null;
  const url = pictureUrl(id);
  return (
    <li>
      <button type="button" aria-label={name} onClick={() => onChoose(id)}>
        {isVideo(id) ? (
          <video src={url} muted preload="metadata" onError={() => setIsLost(true)} />
        ) : (
          <img src={url} alt="" loading="lazy" onError={() => setIsLost(true)} />
        )}
      </button>
    </li>
  );
}
