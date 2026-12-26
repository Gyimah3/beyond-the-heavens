import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { isRun, placeOf } from "@bth/core";
import type { QuizBoard } from "@bth/core";
import { en } from "./en";
import { pictureUrl } from "./pictureUrl";
import { Road } from "./Road";
import "./quiz.css";

/** Four letters for options, so nobody needs to see colours. */
export const optionLetter = (index: number) => "ABCD"[index]!;

/** A class that travels answers with its fingers, so it sees numbers. */
export const optionMark = (index: number, { road }: Pick<QuizBoard, "road">) =>
  road ? `${index + 1}` : optionLetter(index);

const PAPERS = 36;

interface QuizScreenProps {
  board: QuizBoard;
  still: boolean;
  onMissing?: (() => void) | undefined;
}

/** What children see of a quiz: large, bright, and the same places for the same things. */
export function QuizScreen({ board, still, onMissing }: QuizScreenProps) {
  const { phase, kind, options, clues, picture, spot, won, teams, road } = board;
  if (phase === "start") {
    return (
      <div className="quiz" data-phase={phase}>
        <div className="quiz-title">
          <p>{road ? en.waysToPlay.trip.name : isRun(board) ? en.runners : en.quiz}</p>
          <strong>{board.title}</strong>
        </div>
        {road && <Road road={road} tall />}
        <Teams board={board} />
      </div>
    );
  }
  if (phase === "over" && road) {
    return (
      <div className="quiz" data-phase={phase} data-road="true">
        <div className="quiz-title" data-testid="trip-over">
          <strong>{en.tripIsOver}</strong>
          <p>{en.tellAtHome}</p>
        </div>
        <Road road={road} tall />
        {!still && <Papers />}
      </div>
    );
  }
  if (phase === "over" && isRun(board)) {
    return (
      <div className="quiz" data-phase={phase}>
        <div className="quiz-title" data-testid="run-over">
          <strong>{en.runIsOver}</strong>
          <p>{en.tellAtHome}</p>
        </div>
        {!still && <Papers />}
      </div>
    );
  }
  if (phase === "over") return <Winners {...{ board, still }} />;
  const isTold = phase === "told";
  return (
    <div
      className="quiz"
      data-phase={phase}
      data-kind={kind}
      data-run={isRun(board)}
      data-road={road !== null}
    >
      <div className="quiz-top">
        <span>{!road && en.questionOf(board.number, board.count)}</span>
        {phase === "frozen" ? (
          <strong className="quiz-freeze">
            {road ? (kind === "order" ? en.sayOrder : en.showFingers) : en.freeze}
          </strong>
        ) : (
          !isTold && <Clock key={board.number} board={board} />
        )}
      </div>
      <p className="quiz-ask" data-testid="quiz-ask">
        {board.ask}
      </p>
      <div className="quiz-middle">
        {picture && (
          <div className="quiz-picture">
            <img
              src={pictureUrl(picture)}
              alt=""
              draggable={false}
              onError={onMissing}
              style={spot ? zoomed(spot) : undefined}
            />
          </div>
        )}
        {clues.length > 0 && (
          <ol className="quiz-clues">
            {clues.map((clue) => (
              <li key={clue}>{clue}</li>
            ))}
          </ol>
        )}
        <ul className="quiz-options" data-solved={isTold}>
          {options.map(({ text, state }, index) => (
            <li key={text || index} data-state={state} data-corner={index}>
              <b>{kind === "order" && isTold ? index + 1 : optionMark(index, board)}</b>
              <span>{kind === "truth" ? en.trueOrFalse[index] : text}</span>
              {state !== "open" && (
                <i aria-label={en.answerState[state]}>{state === "right" ? "✓" : "✕"}</i>
              )}
            </li>
          ))}
        </ul>
      </div>
      {isTold ? (
        <p className="quiz-why">
          {won && (
            <strong>
              {en.teamGets(teams[won.team]!.name, won.points)}
              {won.streak > 1 && ` · ${en.inARow(won.streak)}`}
            </strong>
          )}
          {road && <strong>{road.hasMoved ? en.oneStep : en.meetAgain}</strong>}
          <span>{board.why}</span>
          <cite>{board.verse}</cite>
        </p>
      ) : null}
      <Teams board={board} />
      {road && <Road road={road} />}
      {isTold && (won || isRun(board)) && !still && <Papers />}
    </div>
  );
}

/** Keeps the wanted place in the middle, as far as the picture reaches. */
const zoomed = ({ x, y, zoom }: { x: number; y: number; zoom: number }): CSSProperties => ({
  transformOrigin: `${x}% ${y}%`,
  transform: `scale(${zoom})`,
});

function Teams({ board: { teams, answering, out, won, phase } }: { board: QuizBoard }) {
  if (teams.length === 0) return null;
  return (
    <ul className="quiz-teams">
      {teams.map(({ name, score }, team) => (
        <li
          key={team}
          data-testid="team"
          data-team={team}
          data-answering={answering === team}
          data-won={phase === "told" && won?.team === team}
          data-out={out.includes(team)}
        >
          <span>{name}</span>
          <b>{score}</b>
        </li>
      ))}
    </ul>
  );
}

function Clock({ board: { endsAt, left, time } }: { board: QuizBoard }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (endsAt === null) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [endsAt]);
  const rest = Math.min(Math.max(endsAt === null ? left : endsAt - now, 0), time);
  const style = { "--part": rest / time } as CSSProperties;
  return (
    <div
      className="quiz-clock"
      role="timer"
      aria-label={en.timeLeft}
      style={style}
      data-short={endsAt !== null && rest <= 5000}
    >
      <b>{Math.ceil(rest / 1000)}</b>
    </div>
  );
}

function Winners({ board: { teams }, still }: { board: QuizBoard; still: boolean }) {
  const winners = teams.filter(({ score }) => placeOf(teams, score) === 1);
  const best = Math.max(...teams.map(({ score }) => score), 1);
  return (
    <div className="quiz" data-phase="over">
      <div className="quiz-title" data-testid="winner">
        <p>{winners.length > 1 ? en.itIsATie : en.theWinner}</p>
        <strong>{winners.map(({ name }) => name).join(" & ")}</strong>
      </div>
      <ol className="quiz-stand">
        {teams.map(({ name, score }, team) => (
          <li
            key={team}
            data-team={team}
            style={{ "--part": Math.max(score, 0) / best } as CSSProperties}
          >
            <span>{name}</span>
            <b>{score}</b>
          </li>
        ))}
      </ol>
      <p className="quiz-thanks">{en.wellPlayed}</p>
      {!still && <Papers />}
    </div>
  );
}

/** Coloured paper that falls once. Each piece has its own place, which never changes. */
function Papers() {
  return (
    <div className="quiz-papers" aria-hidden="true">
      {Array.from({ length: PAPERS }, (_, piece) => (
        <i
          key={piece}
          data-team={piece % 4}
          style={
            {
              left: `${(piece * 61) % 100}%`,
              "--late": `${(piece * 37) % 90}0ms`,
              "--turn": `${360 + ((piece * 97) % 540)}deg`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
