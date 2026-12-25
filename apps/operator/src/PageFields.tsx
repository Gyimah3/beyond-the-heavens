import { useState } from "react";
import { ages, hasHeading, hasPicture, hasText, isVideo, pageLayouts, wordsFor } from "@bth/core";
import type { Age, AgeWords, BibleInfo, ForAges, OwnPage } from "@bth/core";
import type { OperatorBridge } from "@bth/protocol";
import { en, pictureUrl } from "@bth/ui";
import { BibleHelp } from "./BibleHelp";
import { addLessonSound, filesOf, MediaProblem } from "./lessonMedia";
import { AddPicture } from "./LooksPanel";

interface PageFieldsProps {
  bridge: OperatorBridge;
  bibles: BibleInfo[];
  bible: string;
  page: OwnPage;
  age: Age;
  ageName: string;
  title: string;
  onChange: (how: (page: OwnPage) => OwnPage) => void;
  onChooseMedia: () => void;
  /** Something was taken away. This page brings it back. */
  onLost: (text: string, before: OwnPage) => void;
}

const isEach = (words: AgeWords) => typeof words !== "string";

/** What a teacher writes on one page, with a tip from the template. */
export function PageFields(props: PageFieldsProps) {
  const { bridge, page, age, onChange } = props;
  const { layout, picture, sound, guide } = page;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const isByAge = isEach(page.heading) || isEach(page.text);

  const change = (part: Partial<OwnPage>) => onChange((before) => ({ ...before, ...part }));
  const write = (field: "heading" | "text", value: string) =>
    onChange((before) => {
      const words = before[field];
      return { ...before, [field]: typeof words === "string" ? value : { ...words, [age]: value } };
    });
  const split = (words: AgeWords): ForAges =>
    typeof words === "string" ? { young: words, middle: words, older: words } : words;
  const toggleAges = () => {
    if (!isByAge) return change({ heading: split(page.heading), text: split(page.text) });
    const isLost = [page.heading, page.text].some((words) =>
      ages.some((one) => wordsFor(words, one) !== wordsFor(words, age)),
    );
    change({ heading: wordsFor(page.heading, age), text: wordsFor(page.text, age) });
    if (isLost) props.onLost(en.agesJoined(props.ageName), page);
  };
  const addSound = async (file: File) => {
    setBusy(true);
    setProblem(null);
    try {
      const added = await addLessonSound(file, bridge);
      change({ sound: added });
    } catch (error) {
      setProblem(
        error instanceof MediaProblem ? error.message : en.mediaProblems.damaged(file.name),
      );
    } finally {
      setBusy(false);
    }
  };
  const remove = (part: "picture" | "sound") => {
    onChange(({ [part]: _gone, ...rest }) => rest as OwnPage);
    props.onLost(en.mediaRemoved, page);
  };

  const headingLabel =
    layout === "cover" ? en.coverWords : layout === "title" ? en.bigWords : en.slideHeading;
  const textLabel =
    layout === "title" ? en.smallerWords : layout === "verse" ? en.verseWords : en.slideWords;
  const hasVideo = hasPicture(layout) && picture !== undefined && isVideo(picture);
  const largeText = layout === "story" || layout === "points" || layout === "side";

  return (
    <>
      <div className="page-guide">
        <h2>{guide?.name ?? en.pageLayouts[layout]}</h2>
        {guide && <p>{guide.hint}</p>}
      </div>

      {layout === "verse" && (
        <BibleHelp
          bridge={bridge}
          bibles={props.bibles}
          bible={props.bible}
          onVerse={(text, reference) =>
            // The words of the Bible are the same for every age.
            onChange((before) => ({
              ...before,
              text: isEach(before.text) ? { ...split(before.text), [age]: text } : text,
              reference,
            }))
          }
        />
      )}
      {hasPicture(layout) && (
        <div className="page-media">
          {picture &&
            (isVideo(picture) ? (
              // eslint-disable-next-line jsx-a11y/media-has-caption -- files of a church come without them
              <video
                src={pictureUrl(picture)}
                controls
                preload="metadata"
                aria-label={en.tryVideo}
              />
            ) : (
              <img src={pictureUrl(picture)} alt="" />
            ))}
          <div>
            <button type="button" onClick={props.onChooseMedia}>
              {picture ? en.changeMedia : en.chooseMedia}
            </button>
            {picture && (
              <button type="button" className="quiet" onClick={() => remove("picture")}>
                {en.removeMedia}
              </button>
            )}
          </div>
          {hasVideo && <small>{en.videoWaits}</small>}
          {picture?.startsWith("lesson:") && <small>{en.pictureCredit}</small>}
        </div>
      )}
      {hasHeading(layout) && (
        <p>
          <label htmlFor="page-heading">{headingLabel}</label>
          <input
            id="page-heading"
            type="text"
            maxLength={300}
            aria-describedby={layout === "cover" ? "page-heading-hint" : undefined}
            placeholder={layout === "cover" ? props.title : undefined}
            value={wordsFor(page.heading, age)}
            onChange={(event) => write("heading", event.target.value)}
          />
          {layout === "cover" && <small id="page-heading-hint">{en.coverWordsHint}</small>}
        </p>
      )}
      {hasText(layout) && (
        <p>
          <label htmlFor="page-text">{textLabel}</label>
          <textarea
            id="page-text"
            maxLength={4000}
            rows={largeText ? 5 : 3}
            aria-describedby={
              layout === "points" || layout === "side" ? "page-text-hint" : undefined
            }
            value={wordsFor(page.text, age)}
            onChange={(event) => write("text", event.target.value)}
          />
          {(layout === "points" || layout === "side") && (
            <small id="page-text-hint">{en.pointHint}</small>
          )}
        </p>
      )}
      {layout === "verse" && (
        <>
          <p>
            <label htmlFor="page-reference">{en.versePlace}</label>
            <input
              id="page-reference"
              type="text"
              maxLength={200}
              value={page.reference}
              onChange={(event) => change({ reference: event.target.value })}
            />
          </p>
          <label className="check">
            <input
              type="checkbox"
              checked={page.learn}
              onChange={() => change({ learn: !page.learn })}
            />
            {en.learnVerse}
          </label>
        </>
      )}
      {(hasHeading(layout) || hasText(layout)) && (
        <div>
          <label className="check">
            <input type="checkbox" checked={isByAge} onChange={toggleAges} />
            {en.wordsForEachAge}
          </label>
          {isByAge && <small>{en.wordsOfAge(props.ageName)}</small>}
        </div>
      )}
      <fieldset className="page-layouts">
        <legend>{en.layoutOfPage}</legend>
        {pageLayouts.map((one) => (
          <button
            key={one}
            type="button"
            aria-pressed={layout === one}
            onClick={() => change({ layout: one })}
          >
            <i aria-hidden="true" data-layout={one}>
              <b />
              <b />
            </i>
            {en.pageLayouts[one]}
          </button>
        ))}
      </fieldset>
      <p>
        <label htmlFor="page-notes">{en.notes}</label>
        <textarea
          id="page-notes"
          maxLength={8000}
          rows={3}
          placeholder={en.notesHint}
          value={page.teacher}
          onChange={(event) => change({ teacher: event.target.value })}
        />
      </p>
      <div className="page-sound">
        <h3>{en.sound}</h3>
        {hasVideo ? (
          <small>{en.videoHasSound}</small>
        ) : (
          <>
            {sound && (
              <>
                <span>{sound.name}</span>
                {/* eslint-disable-next-line jsx-a11y/media-has-caption -- files of a church come without them */}
                <audio
                  src={pictureUrl(sound.id)}
                  controls
                  preload="metadata"
                  aria-label={en.trySoundFile}
                />
              </>
            )}
            <div>
              <AddPicture
                busy={busy}
                label={sound ? en.changeSound : en.addSound}
                accept={filesOf("sound")}
                onAdd={(file) => void addSound(file)}
              />
              {sound && (
                <button type="button" className="quiet" onClick={() => remove("sound")}>
                  {en.removeMedia}
                </button>
              )}
            </div>
            {problem && <p role="alert">{problem}</p>}
            <small>{en.soundLimits}</small>
          </>
        )}
      </div>
    </>
  );
}
