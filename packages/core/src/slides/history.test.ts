import { expect, test } from "vitest";
import { amend, record, redo, startHistory, undo } from "./history";

test("goes back and forward through every change", () => {
  let history = startHistory("a");
  history = record(history, "b", 0);
  history = record(history, "c", 0);
  expect(undo(history).now).toBe("b");
  expect(undo(undo(undo(history))).now).toBe("a");
  expect(redo(undo(history)).now).toBe("c");
  expect(redo(history)).toBe(history);
});

test("letters of one word are one step, until there is a pause", () => {
  let history = startHistory("");
  history = record(history, "G", 0, "typing");
  history = record(history, "Go", 300, "typing");
  history = record(history, "God", 2000, "typing");
  expect(undo(history).now).toBe("Go");
  expect(undo(undo(history)).now).toBe("");
});

test("after going back, a new change is a new step, and the old future is gone", () => {
  let history = record(record(startHistory("a"), "b", 0, "typing"), "c", 5000, "typing");
  history = record(undo(history), "x", 5001, "typing");
  expect(undo(history).now).toBe("b");
  expect(redo(history).now).toBe("x");
});

test("a change that changes nothing is no step, and neither is an amendment", () => {
  const history = startHistory("a");
  expect(record(history, "a", 0)).toBe(history);
  expect(undo(amend(record(history, "b", 0), "B")).now).toBe("a");
});

test("remembers many steps, but not without end", () => {
  let history = startHistory(0);
  for (let step = 1; step < 500; step += 1) history = record(history, step, 0);
  for (let step = 0; step < 500; step += 1) history = undo(history);
  expect(history.now).toBeGreaterThan(200);
  expect(history.now).toBeLessThan(350);
});
