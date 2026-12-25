import { copySlide, layouts, moveItemTo } from "@bth/core";
import type { Presentation, PresentationSlide } from "@bth/core";
import { en, pictureUrl } from "@bth/ui";
import { AddPicture } from "./LooksPanel";

interface SlidesEditorProps {
  presentation: Presentation;
  /** The slide in the Preview is the one that is edited. */
  index: number;
  isSaved: boolean;
  adding: boolean;
  onChange: (how: (presentation: Presentation) => Presentation) => void;
  onSelect: (index: number) => void;
  /** One picture goes on this slide. More become slides of their own. */
  onAddPictures: (files: File[], into?: string) => void;
  onDeleteSlide: (slide: PresentationSlide) => void;
  onDeleteAll: () => void;
  onDone: () => void;
}

export const newSlide = (layout: PresentationSlide["layout"]): PresentationSlide => ({
  id: crypto.randomUUID(),
  layout,
  heading: "",
  text: "",
});

/** Everything is saved while it is typed, so a power cut never takes a sermon away. */
export function SlidesEditor(props: SlidesEditorProps) {
  const { presentation, index, adding, onChange, onSelect } = props;
  const { slides } = presentation;
  const slide = slides[index];

  const change = (part: Partial<PresentationSlide>) => {
    if (!slide) return;
    onChange((before) => ({
      ...before,
      slides: before.slides.map((one) => (one.id === slide.id ? { ...one, ...part } : one)),
    }));
  };
  const add = () => {
    onChange((before) => ({
      ...before,
      slides: before.slides.toSpliced(index + 1, 0, newSlide("points")),
    }));
    onSelect(Math.min(index + 1, slides.length));
  };
  const move = (to: number) => {
    if (!slide) return;
    onChange((before) => ({ ...before, slides: moveItemTo(before.slides, slide.id, to) }));
    onSelect(to);
  };

  return (
    <div className="slides-editor">
      <div className="fields">
        <p>
          <label htmlFor="slides-name">{en.slidesName}</label>
          <input
            id="slides-name"
            type="text"
            maxLength={200}
            placeholder={en.slidesNameHint}
            value={presentation.title}
            onChange={(event) => {
              const title = event.target.value;
              onChange((before) => ({ ...before, title }));
            }}
          />
        </p>
        {slide && (
          <>
            <fieldset className="choice">
              <legend>{en.slideOf(index + 1, slides.length)}</legend>
              {layouts.map((layout) => (
                <button
                  key={layout}
                  type="button"
                  aria-pressed={slide.layout === layout}
                  onClick={() => change({ layout })}
                >
                  {en.layouts[layout]}
                </button>
              ))}
            </fieldset>
            {(slide.layout === "picture" || slide.layout === "side") && (
              <div className="slide-picture">
                {slide.picture && <SlidePicture picture={slide.picture} />}
                <AddPicture
                  busy={adding}
                  label={slide.picture ? en.changePicture : en.choosePicture}
                  onAdd={(file) => props.onAddPictures([file], slide.id)}
                />
              </div>
            )}
            {slide.layout !== "picture" && (
              <p>
                <label htmlFor="slide-heading">{en.slideHeading}</label>
                <input
                  id="slide-heading"
                  type="text"
                  maxLength={500}
                  value={slide.heading}
                  onChange={(event) => change({ heading: event.target.value })}
                />
              </p>
            )}
            <p>
              <label htmlFor="slide-text">
                {slide.layout === "picture" ? en.caption : en.slideWords}
              </label>
              <textarea
                id="slide-text"
                maxLength={10_000}
                rows={5}
                aria-describedby="slide-text-hint"
                value={slide.text}
                onChange={(event) => change({ text: event.target.value })}
              />
              {slide.layout !== "picture" && <small id="slide-text-hint">{en.pointHint}</small>}
            </p>
            <div className="slide-tools">
              <button type="button" disabled={index === 0} onClick={() => move(index - 1)}>
                {en.moveEarlier}
              </button>
              <button
                type="button"
                disabled={index === slides.length - 1}
                onClick={() => move(index + 1)}
              >
                {en.moveLater}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange((before) => copySlide(before, slide.id, crypto.randomUUID()));
                  onSelect(index + 1);
                }}
              >
                {en.copySlide}
              </button>
              <button type="button" onClick={() => props.onDeleteSlide(slide)}>
                {en.deleteSlide}
              </button>
            </div>
          </>
        )}
        <small>{en.addPicturesHint}</small>
        <button type="button" className="quiet" onClick={props.onDeleteAll}>
          {en.deleteAllSlides}
        </button>
      </div>
      <div className="actions">
        <button type="button" onClick={add}>
          {en.newSlide}
        </button>
        <AddPicture busy={adding} label={en.addPictures} onAddAll={props.onAddPictures} />
        <button type="button" className="main" onClick={props.onDone}>
          {en.done}
        </button>
        <output>{props.isSaved ? en.saved : en.saving}</output>
      </div>
    </div>
  );
}

function SlidePicture({ picture }: { picture: string }) {
  const url = pictureUrl(picture);
  return /\.(mp4|webm)$/.test(picture) ? <video src={url} muted /> : <img src={url} alt="" />;
}
