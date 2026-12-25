import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  backgroundOf,
  builtInDesigns,
  designOf,
  drawPage,
  findTheme,
  newSlide,
  slidesFromTemplate,
  wideSize,
  withExamples,
} from "@bth/core";
import type {
  Design,
  Presentation,
  PresentationSlide,
  SlideObject,
  SlideTemplate,
  Theme,
} from "@bth/core";
import { PageScreen } from "@bth/ui";
import { en } from "@bth/ui/en";
import { Tool } from "./controls";
import { Icon } from "./icons";
import { isPowerPoint } from "./pictureFiles";

const say = en.slideEditor.gallery;
const nextId = () => crypto.randomUUID();

const pictureHint = ({ kind }: SlideObject) => (kind === "picture" ? say.picture : undefined);

interface PreviewProps {
  slide: PresentationSlide;
  design: Design;
}

function Preview({ slide, design }: PreviewProps) {
  return (
    <span className="frame" aria-hidden="true">
      <PageScreen
        still
        look={backgroundOf(slide, design)}
        page={drawPage(slide, design, wideSize, { prompt: pictureHint })}
      />
    </span>
  );
}

interface GalleryProps {
  templates: SlideTemplate[];
  themes: Theme[];
  churchTheme: string;
  alerts: ReactNode;
  isOpening: boolean;
  onBegin: (presentation: Presentation) => void;
  onOpenFile: (file?: File) => void;
  onCancel: () => void;
}

/** What someone sees before there are slides: nothing yet, or a template to begin with. */
export function Gallery(props: GalleryProps) {
  const { templates, onBegin } = props;
  const [chosen, setChosen] = useState<SlideTemplate | null>(null);
  const church = useMemo(
    () => designOf(findTheme(props.themes, undefined, props.churchTheme)),
    [props.themes, props.churchTheme],
  );
  const samples = useMemo(
    () => templates.map((one) => withExamples(slidesFromTemplate(one, nextId))),
    [templates],
  );
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus({ preventScroll: true }), []);
  const blank = () => onBegin({ id: nextId(), title: "", slides: [newSlide("title", nextId)] });

  return (
    <div
      className="gallery"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = [...event.dataTransfer.files].find(isPowerPoint);
        if (file) props.onOpenFile(file);
      }}
    >
      <header>
        <button type="button" className="to-back" onClick={props.onCancel}>
          <Icon name="before" />
          {en.back}
        </button>
        <h1>{en.newSlides}</h1>
        <output>{props.isOpening && en.slideEditor.file.opening}</output>
        <button type="button" disabled={props.isOpening} onClick={() => props.onOpenFile()}>
          {en.slideEditor.openFile}
        </button>
      </header>
      {props.alerts}
      <main>
        <p>{say.about}</p>
        <ul>
          <li>
            <button ref={first} type="button" onClick={blank}>
              <Preview slide={newSlide("blank", nextId)} design={church} />
              <b>{say.blank}</b>
              <small>{say.blankAbout}</small>
            </button>
          </li>
          {templates.map((template, index) => (
            <li key={template.id}>
              <button type="button" onClick={() => setChosen(template)}>
                <Preview slide={samples[index]![0]!} design={designsOf(template)[0]!} />
                <b>{template.name}</b>
                <small>{template.about}</small>
              </button>
            </li>
          ))}
        </ul>
      </main>
      {chosen && (
        <Details
          template={chosen}
          slides={samples[templates.indexOf(chosen)]!}
          church={{ ...church, id: "", name: en.slideEditor.churchLook }}
          onBegin={onBegin}
          onClose={() => setChosen(null)}
        />
      )}
    </div>
  );
}

const designsOf = ({ designs }: SlideTemplate) =>
  designs.flatMap((id) => builtInDesigns.find((one) => one.id === id) ?? []);

interface DetailsProps {
  template: SlideTemplate;
  slides: PresentationSlide[];
  church: Design;
  onBegin: (presentation: Presentation) => void;
  onClose: () => void;
}

/** One template, large enough to read, in each of its designs. */
function Details({ template, slides, church, onBegin, onClose }: DetailsProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const designs = [...designsOf(template), church];
  const [design, setDesign] = useState(designs[0]!);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const go = (by: number) => {
    setIndex((before) => Math.min(Math.max(before + by, 0), slides.length - 1));
  };
  const begin = () => {
    onBegin({
      id: nextId(),
      title: template.name,
      slides: slidesFromTemplate(template, nextId),
      ...(design.id && { theme: design.id }),
    });
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys and the click only add to its buttons
    <dialog
      ref={dialog}
      className="template"
      aria-labelledby="template-name"
      onClose={onClose}
      onClick={(event) => {
        // Beside it, which belongs to the dialog itself.
        if (event.target === dialog.current) dialog.current.close();
      }}
      onKeyDown={(event) => {
        if (event.key === "PageDown" || event.key === "ArrowRight") go(1);
        if (event.key === "PageUp" || event.key === "ArrowLeft") go(-1);
      }}
    >
      <div>
        <section aria-label={say.preview}>
          <Preview slide={slides[index]!} design={design} />
          <div className="template-steps">
            <Tool icon="before" label={say.before} disabled={index === 0} onPress={() => go(-1)} />
            <output>{say.count(index + 1, slides.length)}</output>
            <Tool
              icon="after"
              label={say.after}
              disabled={index === slides.length - 1}
              onPress={() => go(1)}
            />
          </div>
        </section>
        <section>
          <h2 id="template-name">{template.name}</h2>
          <p>{template.about}</p>
          <h3>{say.designs}</h3>
          <div className="template-designs">
            {designs.map((one) => (
              <button
                key={one.id}
                type="button"
                aria-pressed={one.id === design.id}
                onClick={() => setDesign(one)}
              >
                <Preview slide={slides[index]!} design={one} />
                {one.name}
              </button>
            ))}
          </div>
          <p className="hint">{say.hint}</p>
          <footer>
            <button type="button" className="quiet" onClick={() => dialog.current?.close()}>
              {en.cancel}
            </button>
            <button type="button" className="go" onClick={begin}>
              {say.use}
            </button>
          </footer>
        </section>
      </div>
    </dialog>
  );
}
