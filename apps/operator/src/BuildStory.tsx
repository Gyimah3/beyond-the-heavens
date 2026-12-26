import { useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";
import {
  buildable,
  changePiece,
  FULL,
  isReady,
  missingIn,
  openMoment,
  pictureOf,
  placePiece,
  SCENE,
  startBuild,
  takeAway,
} from "@bth/core";
import type {
  Age,
  Backdrop,
  StoryBuild,
  BuildStory as Story,
  Lesson,
  ScenePiece,
  StoryPiece,
} from "@bth/core";
import { en, pictureUrl } from "@bth/ui";
import { BackdropPicture, FrontPicture } from "./Backdrops";
import { Listen } from "./PlayGames";
import type { GameProps } from "./PlayGames";
import { stopSpeaking } from "./speech";
import { drawings } from "./storyPieces";

const words = en.build;
const STEP = 30;
const GROWTH = 1.25;
/** A finger that moves less than this only taps. */
const TAP = 8;
/** These are behind everything that stands on the ground. */
const farAway: ScenePiece[] = ["stable", "rainbow", "sun", "moon", "star"];

const Drawing = ({ piece }: { piece: ScenePiece }) => {
  const { width, height, art } = drawings[piece];
  return (
    <svg viewBox={`-6 -6 ${width + 12} ${height + 12}`} aria-hidden="true">
      {art}
    </svg>
  );
};

/** In percent of the picture, so that it is the same at every size. */
function placeOf({ piece, x, y, size, isTurned }: StoryPiece): CSSProperties {
  const { width, height } = drawings[piece];
  return {
    left: `${((x - (width * size) / 2) / SCENE.width) * 100}%`,
    top: `${((y - height * size) / SCENE.height) * 100}%`,
    width: `${((width * size) / SCENE.width) * 100}%`,
    height: `${((height * size) / SCENE.height) * 100}%`,
    zIndex: farAway.includes(piece) ? 1 : 10 + Math.round(y),
    ...(isTurned && { transform: "scaleX(-1)" }),
  };
}

/** A picture that is finished, as it is shown while the child tells the story. */
function Finished({ backdrop, pieces }: { backdrop: Backdrop; pieces: StoryPiece[] }) {
  return (
    <div className="scene" data-testid="scene">
      <BackdropPicture name={backdrop} />
      {pieces.map((one, index) => (
        <span
          key={one.id}
          className="scene-piece"
          style={{ ...placeOf(one), "--late": `${Math.min(index * 120, 1500)}ms` } as CSSProperties}
        >
          <Drawing piece={one.piece} />
        </span>
      ))}
      <FrontPicture name={backdrop} />
    </div>
  );
}

interface BuildStoryProps extends GameProps {
  stories: Lesson[];
}

/** A child makes the pictures of a story, and then tells it with them. Nothing is wrong here. */
export function BuildStory(props: BuildStoryProps) {
  const { stories, hear } = props;
  const [story, setStory] = useState<Story | null>(null);
  const lesson = stories.find(({ id }) => id === story?.lesson);
  if (story && lesson) {
    return <Builder key={story.lesson} {...props} story={story} lesson={lesson} />;
  }
  return (
    <section className="play-choices">
      <h1>{words.which}</h1>
      <div className="play-stories">
        {buildable.map((one) => {
          const about = stories.find(({ id }) => id === one.lesson);
          return (
            about && (
              <button
                key={one.lesson}
                type="button"
                onClick={() => {
                  hear("start");
                  setStory(one);
                }}
              >
                <img src={pictureUrl(about.picture)} alt="" draggable={false} />
                <b>{about.title}</b>
              </button>
            )
          );
        })}
      </div>
    </section>
  );
}

interface Drag {
  /** Null until a finger on the tray has moved far enough. */
  id: number | null;
  /** From the finger to the place where the piece stands. */
  right: number;
  down: number;
  fromX: number;
  fromY: number;
}

function Builder(props: BuildStoryProps & { story: Story; lesson: Lesson }) {
  const { story, lesson, hear } = props;
  const age: Age = props.age;
  const [build, setBuild] = useState<StoryBuild>(() => startBuild(story));
  const [chosen, setChosen] = useState<number | null>(null);
  const [part, setPart] = useState<"build" | "tell" | "done">("build");
  const [isHelped, setIsHelped] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const wasDragged = useRef(false);

  const moment = story.moments[build.at]!;
  const isLast = build.at === story.moments.length - 1;
  const told = lesson.pages[moment.page]!.words[age];
  const pieces = pictureOf(build);
  const picked = pieces.find(({ id }) => id === chosen);

  const turnTo = (at: number) => {
    stopSpeaking();
    setChosen(null);
    setIsHelped(false);
    setBuild(openMoment(story, build, at));
  };

  if (part === "done") {
    return (
      <section className="play-result journey-done" data-testid="build-done">
        <h1>{words.done}</h1>
        <p>{en.journey.tell}</p>
        <blockquote>{lesson.remember}</blockquote>
        <Listen text={`${en.journey.tell} ${lesson.remember}`} />
        <div>
          <button type="button" className="play-main" onClick={props.onAgain}>
            {words.another}
          </button>
          <button type="button" onClick={props.onOther}>
            {en.alone.otherGame}
          </button>
        </div>
      </section>
    );
  }

  if (part === "tell") {
    const ask = words.tells[story.lesson]?.[build.at] ?? "";
    return (
      <section className="build" data-part="tell">
        <p className="play-progress">
          {words.tellIt} · {en.journey.page(build.at + 1, story.moments.length)}
        </p>
        <h1>{isHelped ? told : ask}</h1>
        <div className="build-table">
          <div className="scene-room">
            <Finished key={build.at} backdrop={moment.backdrop} pieces={pieces} />
          </div>
        </div>
        <div className="build-actions">
          <Listen key={`${build.at}${isHelped}`} text={isHelped ? told : ask} />
          {!isHelped && (
            <button type="button" onClick={() => setIsHelped(true)}>
              {words.help}
            </button>
          )}
          {build.at > 0 && (
            <button type="button" onClick={() => turnTo(build.at - 1)}>
              {en.journey.back}
            </button>
          )}
          <button
            type="button"
            className="play-main"
            onClick={() => {
              if (!isLast) return turnTo(build.at + 1);
              stopSpeaking();
              hear("winner");
              setPart("done");
            }}
          >
            {isLast ? words.finish : en.journey.on}
          </button>
        </div>
      </section>
    );
  }

  /** From a place on the screen to a place in the picture. */
  const inScene = ({ clientX, clientY }: PointerEvent) => {
    const box = scene.current!.getBoundingClientRect();
    return {
      x: ((clientX - box.left) / box.width) * SCENE.width,
      y: ((clientY - box.top) / box.height) * SCENE.height,
    };
  };
  const add = (piece: ScenePiece) => {
    const next = placePiece(story, build, piece);
    if (next === build) return null;
    hear("tick");
    setBuild(next);
    setChosen(build.nextId);
    return build.nextId;
  };
  const pickUp = (event: PointerEvent, piece: StoryPiece) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = inScene(event);
    const { clientX: fromX, clientY: fromY } = event;
    drag.current = { id: piece.id, right: piece.x - x, down: piece.y - y, fromX, fromY };
    setChosen(piece.id);
  };
  const reach = (event: PointerEvent, piece: ScenePiece) => {
    wasDragged.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    const down = drawings[piece].height / 2;
    drag.current = { id: null, right: 0, down, fromX: event.clientX, fromY: event.clientY };
  };
  const move = (event: PointerEvent, fromTray?: ScenePiece) => {
    const held = drag.current;
    if (!held) return;
    const { x, y } = inScene(event);
    const far = Math.hypot(event.clientX - held.fromX, event.clientY - held.fromY) > TAP;
    if (held.id === null) {
      if (!far || !fromTray || wasDragged.current) return;
      wasDragged.current = true;
      held.id = add(fromTray);
      // A fast finger may not move again, so the piece comes to it at once.
    }
    if (held.id === null || (!far && !wasDragged.current)) return;
    const { id } = held;
    setBuild((before) => changePiece(before, id, { x: x + held.right, y: y + held.down }));
  };
  const letGo = () => {
    drag.current = null;
  };
  const moveWithKeys = (event: KeyboardEvent, { id, x, y }: StoryPiece) => {
    const ways: Record<string, [number, number]> = {
      ArrowLeft: [-STEP, 0],
      ArrowRight: [STEP, 0],
      ArrowUp: [0, -STEP],
      ArrowDown: [0, STEP],
    };
    const way = ways[event.key];
    if (!way) return;
    event.preventDefault();
    setChosen(id);
    setBuild(changePiece(build, id, { x: x + way[0], y: y + way[1] }));
  };
  const resize = (by: number) =>
    picked && setBuild(changePiece(build, picked.id, { size: picked.size * by }));
  const missing = missingIn(story, build);
  const isFull = pieces.length >= FULL;

  return (
    <section className="build" data-part="build">
      <p className="build-words">
        <b>{en.journey.page(build.at + 1, story.moments.length)}</b> {told}
      </p>
      <h1>{words.asks[story.lesson]?.[build.at]}</h1>
      <div className="build-table">
        <div className="scene-room">
          <div ref={scene} className="scene" data-testid="scene" data-backdrop={moment.backdrop}>
            <BackdropPicture name={moment.backdrop} />
            {pieces.map((one) => (
              <button
                key={one.id}
                type="button"
                className="scene-piece"
                aria-label={words.pieces[one.piece]}
                aria-pressed={one.id === chosen}
                style={placeOf(one)}
                onPointerDown={(event) => pickUp(event, one)}
                onPointerMove={(event) => move(event)}
                onPointerUp={letGo}
                onPointerCancel={letGo}
                onClick={() => setChosen(one.id)}
                onKeyDown={(event) => moveWithKeys(event, one)}
              >
                <Drawing piece={one.piece} />
              </button>
            ))}
            <FrontPicture name={moment.backdrop} />
          </div>
        </div>
        <fieldset className="tray" aria-label={words.tray}>
          {moment.tray.map((piece) => (
            <button
              key={piece}
              type="button"
              aria-label={words.add(words.pieces[piece])}
              data-needed={missing.includes(piece)}
              onPointerDown={(event) => reach(event, piece)}
              onPointerMove={(event) => move(event, piece)}
              onPointerUp={letGo}
              onPointerCancel={letGo}
              onClick={() => {
                if (!wasDragged.current) add(piece);
                wasDragged.current = false;
              }}
            >
              <Drawing piece={piece} />
            </button>
          ))}
        </fieldset>
      </div>
      <div className="build-actions">
        <Listen key={build.at} text={`${told} ${words.asks[story.lesson]?.[build.at]}`} />
        <fieldset aria-label={words.tools} disabled={!picked}>
          <button type="button" aria-label={words.larger} onClick={() => resize(GROWTH)}>
            +
          </button>
          <button type="button" aria-label={words.smaller} onClick={() => resize(1 / GROWTH)}>
            −
          </button>
          <button
            type="button"
            aria-label={words.turn}
            onClick={() =>
              picked && setBuild(changePiece(build, picked.id, { isTurned: !picked.isTurned }))
            }
          >
            ⇄
          </button>
          <button
            type="button"
            aria-label={words.away}
            onClick={() => {
              if (picked) setBuild(takeAway(build, picked.id));
              setChosen(null);
            }}
          >
            ✕
          </button>
        </fieldset>
        <output>{isFull ? words.full : ""}</output>
        {build.at > 0 && (
          <button type="button" onClick={() => turnTo(build.at - 1)}>
            {en.journey.back}
          </button>
        )}
        <button
          type="button"
          className="play-main"
          disabled={!isReady(story, build)}
          onClick={() => {
            hear("right");
            if (!isLast) return turnTo(build.at + 1);
            turnTo(0);
            setPart("tell");
          }}
        >
          {isLast ? words.nowTell : en.journey.on}
        </button>
      </div>
    </section>
  );
}
