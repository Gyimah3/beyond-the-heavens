import { ages, questionNeeds } from "@bth/core";
import type { QuizQuestion } from "@bth/core";
import type { ChildrenWords } from "@bth/protocol";
import { en } from "@bth/ui";
import { questionKinds } from "./quizPreview";
import type { QuestionKind } from "./quizPreview";
import { SpotPicker } from "./SpotPicker";

/** More does not fit on the screen, where these have a fixed size. */
const longest = { ask: 90, line: 34, clue: 60, why: 90, verse: 40 };

export function KindChooser({ onKind }: { onKind: (kind: QuestionKind) => void }) {
  return (
    <section className="question-kinds" aria-labelledby="which-kind">
      <h2 id="which-kind">{en.whichKind}</h2>
      {questionKinds.map((kind) => (
        <button key={kind} type="button" onClick={() => onKind(kind)}>
          <b>{en.questionKinds[kind].name}</b>
          <small>{en.questionKinds[kind].about}</small>
        </button>
      ))}
    </section>
  );
}

interface QuestionFieldsProps {
  question: QuizQuestion;
  names: ChildrenWords;
  onChange: (question: QuizQuestion) => void;
  onChoosePicture: () => void;
}

export function QuestionFields(props: QuestionFieldsProps) {
  const { question, names, onChange } = props;
  const { kind } = question;
  const need = questionNeeds(question);
  const setLine = (all: string[], at: number, value: string) => all.with(at, value);
  // Four lines, also when a question of the app has fewer.
  const four = (all: string[]) => [...all, "", "", "", ""].slice(0, 4);

  return (
    <>
      <h2>{en.questionKinds[kind].name}</h2>
      {need && (
        <output className="warning">
          {en.questionNeeds[need]} <small>{en.leftOut}</small>
        </output>
      )}
      <Line
        id="question-ask"
        label={kind === "truth" ? en.sentence : en.question}
        most={longest.ask}
        rows={2}
        value={question.ask}
        onChange={(ask) => onChange({ ...question, ask })}
      />
      {question.kind === "truth" && (
        <fieldset className="two-choices">
          <legend>{en.isItTrue}</legend>
          {[true, false].map((isTrue) => (
            <label key={`${isTrue}`} className="check">
              <input
                type="radio"
                name="is-true"
                checked={question.isTrue === isTrue}
                onChange={() => onChange({ ...question, isTrue })}
              />
              {en.trueOrFalse[isTrue ? 0 : 1]}
            </label>
          ))}
        </fieldset>
      )}
      {question.kind === "picture" && (
        <div className="page-media">
          {question.picture && (
            <SpotPicker
              picture={question.picture}
              spot={question.spot}
              onSpot={(spot) => onChange({ ...question, spot })}
            />
          )}
          <div>
            <button type="button" onClick={props.onChoosePicture}>
              {question.picture ? en.changePicture : en.choosePicture}
            </button>
          </div>
          {question.picture.startsWith("lesson:") && <small>{en.pictureCredit}</small>}
        </div>
      )}
      {question.kind === "clues" && (
        <div className="question-lines">
          <small>{en.cluesHint}</small>
          {[...question.clues, "", "", ""]
            .slice(0, Math.max(3, question.clues.length))
            .map((clue, at, all) => (
              <Line
                key={at}
                id={`clue-${at}`}
                label={en.clue(at + 1)}
                most={longest.clue}
                value={clue}
                onChange={(value) => onChange({ ...question, clues: setLine(all, at, value) })}
              />
            ))}
        </div>
      )}
      {question.kind === "order" && (
        <div className="question-lines">
          <small>{en.eventsHint}</small>
          {four(question.events).map((event, at, all) => (
            <Line
              key={at}
              id={`event-${at}`}
              label={en.event(at + 1)}
              most={longest.line}
              value={event}
              onChange={(value) => onChange({ ...question, events: setLine(all, at, value) })}
            />
          ))}
        </div>
      )}
      {"options" in question && (
        <div className="question-lines">
          {four(question.options).map((option, at, all) => (
            <Line
              key={at}
              id={`option-${at}`}
              label={at === 0 ? en.rightOne : en.wrongOne(at)}
              isRight={at === 0}
              most={longest.line}
              value={option}
              onChange={(value) => onChange({ ...question, options: setLine(all, at, value) })}
            />
          ))}
        </div>
      )}
      <Line
        id="question-why"
        label={en.why}
        hint={en.whyHint}
        most={longest.why}
        rows={2}
        value={question.why}
        onChange={(why) => onChange({ ...question, why })}
      />
      <Line
        id="question-verse"
        label={en.questionVerse}
        hint={en.questionVerseHint}
        most={longest.verse}
        value={question.verse}
        onChange={(verse) => onChange({ ...question, verse })}
      />
      <fieldset className="two-choices">
        <legend>{en.forWhom}</legend>
        {ages.map((age) => (
          <label key={age} className="check">
            <input
              type="checkbox"
              checked={question.ages.includes(age)}
              onChange={(event) => {
                const { checked } = event.target;
                const chosen = ages.filter((one) =>
                  one === age ? checked : question.ages.includes(one),
                );
                onChange({ ...question, ages: chosen });
              }}
            />
            {en.ages[age]}
            {names.ages[age] && <small>{names.ages[age]}</small>}
          </label>
        ))}
      </fieldset>
    </>
  );
}

interface LineProps {
  id: string;
  label: string;
  hint?: string;
  most: number;
  rows?: number;
  isRight?: boolean;
  value: string;
  onChange: (value: string) => void;
}

function Line({ id, label, hint, most, rows, isRight = false, value, onChange }: LineProps) {
  const props = {
    id,
    // What was written elsewhere may be longer, and must not be cut.
    maxLength: Math.max(most, value.length),
    placeholder: hint,
    value,
  };
  return (
    <p data-right={isRight}>
      <label htmlFor={id}>{label}</label>
      {rows ? (
        <textarea
          {...props}
          rows={rows}
          // One line on the screen, which breaks by itself.
          onChange={(event) => onChange(event.target.value.replaceAll("\n", " "))}
        />
      ) : (
        <input type="text" {...props} onChange={(event) => onChange(event.target.value)} />
      )}
      {value.length >= most && <small>{en.mostLetters}</small>}
    </p>
  );
}
