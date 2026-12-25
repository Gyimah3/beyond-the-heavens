import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { applyCommand, currentSlide, initialLiveState } from "./live";
import type { Deck, LiveCommand, LiveState } from "./live";
import { plainLook } from "./theme";

const deck: Deck = {
  itemId: "a",
  kind: "text",
  title: "T",
  slides: [
    { id: "1", text: "one", look: plainLook },
    { id: "2", text: "two", look: plainLook },
  ],
};
const live = applyCommand(initialLiveState, { type: "goLive", deck, index: 0 });

test("starts with nothing showing", () => {
  expect(currentSlide(initialLiveState)).toBeNull();
});

test("goLive shows the chosen slide", () => {
  expect(currentSlide(live)?.text).toBe("one");
});

test("goLive clamps an index outside the deck", () => {
  expect(applyCommand(initialLiveState, { type: "goLive", deck, index: 9 }).index).toBe(1);
  expect(applyCommand(initialLiveState, { type: "goLive", deck, index: -3 }).index).toBe(0);
});

test("goLive with no slides leaves state unchanged", () => {
  const empty = { ...deck, slides: [] };
  expect(applyCommand(live, { type: "goLive", deck: empty, index: 0 })).toBe(live);
});

test("next stops at the last slide", () => {
  const end = applyCommand(live, { type: "next" });
  expect(end.index).toBe(1);
  expect(applyCommand(end, { type: "next" })).toBe(end);
});

test("previous goes back and stops at the first slide", () => {
  const second = applyCommand(live, { type: "next" });
  expect(applyCommand(second, { type: "previous" }).index).toBe(0);
  expect(applyCommand(live, { type: "previous" })).toBe(live);
});

test("next and previous do nothing before anything is live", () => {
  expect(applyCommand(initialLiveState, { type: "next" })).toBe(initialLiveState);
  expect(applyCommand(initialLiveState, { type: "previous" })).toBe(initialLiveState);
});

test("black and logo toggle and replace each other", () => {
  const black = applyCommand(live, { type: "black" });
  expect(black.cover).toBe("black");
  expect(applyCommand(black, { type: "logo" }).cover).toBe("logo");
  expect(applyCommand(black, { type: "black" }).cover).toBe("none");
});

test("next while black moves on but stays black", () => {
  const state = applyCommand(applyCommand(live, { type: "black" }), { type: "next" });
  expect([state.index, state.cover]).toEqual([1, "black"]);
});

test("clear toggles text only", () => {
  const cleared = applyCommand(live, { type: "clear" });
  expect(cleared.textHidden).toBe(true);
  expect(currentSlide(cleared)?.text).toBe("one");
  expect(applyCommand(cleared, { type: "clear" }).textHidden).toBe(false);
});

test("logo shows the church's own logo, or ours", () => {
  const own = applyCommand(live, { type: "logo", picture: "mine.webp" });
  expect(own).toMatchObject({ cover: "logo", logo: "mine.webp" });
  const off = applyCommand(own, { type: "logo" });
  expect(off.cover).toBe("none");
  expect(applyCommand(off, { type: "logo" })).toMatchObject({ cover: "logo", logo: null });
});

test("goLive removes black, logo and clear", () => {
  const covered = applyCommand(applyCommand(live, { type: "black" }), { type: "clear" });
  const state = applyCommand(covered, { type: "goLive", deck, index: 1 });
  expect([state.cover, state.textHidden]).toEqual(["none", false]);
});

test("editing the source deck does not change what is live", () => {
  const draft = structuredClone(deck);
  const state = applyCommand(initialLiveState, { type: "goLive", deck: draft, index: 0 });
  draft.slides[0]!.text = "changed";
  expect(currentSlide(state)?.text).toBe("one");
});

test("revision rises by one on each change", () => {
  expect(applyCommand(live, { type: "next" }).revision).toBe(live.revision + 1);
});

test("any order of commands keeps a valid slide position", () => {
  const command: fc.Arbitrary<LiveCommand> = fc.oneof(
    fc
      .constantFrom("next", "previous", "black", "clear", "logo")
      .map((type) => ({ type }) as LiveCommand),
    fc.record({
      type: fc.constant("goLive" as const),
      index: fc.oneof(fc.integer(), fc.double(), fc.constant(Number.NaN)),
      deck: fc.nat(5).map((count) => ({
        ...deck,
        slides: Array.from({ length: count }, (_, i) => ({ ...deck.slides[0]!, id: `${i}` })),
      })),
    }),
  );
  fc.assert(
    fc.property(fc.array(command, { maxLength: 30 }), (commands) => {
      const state = commands.reduce(applyCommand, initialLiveState);
      expect(state.deck === null).toBe(currentSlide(state) === null);
    }),
  );
});

test("an update changes only what is live, and never uncovers the screen", () => {
  const changed = { ...deck, slides: [{ id: "1", text: "new", look: plainLook }] };
  const black = applyCommand(live, { type: "black" });
  const next = applyCommand(black, { type: "update", deck: changed });
  expect(next).toMatchObject({ cover: "black", index: 0 });
  expect(currentSlide(next)?.text).toBe("new");
  expect(applyCommand(live, { type: "update", deck: { ...changed, itemId: "b" } })).toBe(live);
  expect(applyCommand(initialLiveState, { type: "update", deck: changed })).toBe(initialLiveState);
});

describe("steps of a slide", () => {
  const page = (steps: number) => ({ width: 960, height: 540, objects: [], steps });
  const stepped: Deck = {
    itemId: "s",
    kind: "slides",
    title: "",
    slides: [
      { id: "a", text: "", look: plainLook, page: page(2) },
      { id: "b", text: "", look: plainLook, page: page(0), skipped: true },
      { id: "c", text: "", look: plainLook, page: page(1) },
    ],
  };
  const from = (index = 0) =>
    applyCommand(initialLiveState, { type: "goLive", deck: stepped, index });
  const press = (state: LiveState, ...types: ("next" | "previous")[]) =>
    types.reduce((now, type) => applyCommand(now, { type }), state);
  const place = ({ index, step }: LiveState) => [index, step];

  test("Next shows the steps first, then the next slide, and passes hidden slides by", () => {
    expect(place(from())).toEqual([0, 0]);
    expect(place(press(from(), "next", "next"))).toEqual([0, 2]);
    expect(place(press(from(), "next", "next", "next"))).toEqual([2, 0]);
    const end = press(from(2), "next");
    expect(press(end, "next")).toBe(end);
  });

  test("Previous takes steps back, and comes to the whole slide before", () => {
    expect(place(press(from(2), "next", "previous"))).toEqual([2, 0]);
    expect(place(press(from(2), "previous"))).toEqual([0, 2]);
    expect(press(from(), "previous")).toEqual(from());
  });

  test("a hidden slide can still be chosen", () => {
    expect(place(from(1))).toEqual([1, 0]);
    expect(place(press(from(1), "next"))).toEqual([2, 0]);
  });

  test("an update keeps the step that is shown, if it is still there", () => {
    const shown = press(from(), "next", "next");
    const shorter = { ...stepped, slides: [{ ...stepped.slides[0]!, page: page(1) }] };
    expect(place(applyCommand(shown, { type: "update", deck: stepped }))).toEqual([0, 2]);
    expect(place(applyCommand(shown, { type: "update", deck: shorter }))).toEqual([0, 1]);
  });

  test("changed slides stay at the slide that the church sees, wherever it is now", () => {
    const [a, b, c] = stepped.slides;
    const changed = { ...stepped, slides: [a!, { ...b!, id: "new" }, b!, { ...c!, text: "!" }] };
    const next = applyCommand(press(from(2), "next"), { type: "update", deck: changed });
    expect(place(next)).toEqual([3, 1]);
    expect(currentSlide(next)?.text).toBe("!");
  });
});

const film: Deck = {
  ...deck,
  slides: [
    { id: "1", text: "one", look: plainLook, video: "a.mp4" },
    { id: "2", text: "two", look: plainLook, sound: "b.mp3" },
    { id: "3", text: "three", look: plainLook },
  ],
};
const film1 = applyCommand(initialLiveState, { type: "goLive", deck: film, index: 0 });
const playing = applyCommand(film1, { type: "play", now: 1000 });

test("a video or sound plays only when it is asked for, and goes on after a pause", () => {
  expect(film1.playing).toBeNull();
  expect(playing.playing).toEqual({ at: 0, since: 1000 });
  expect(applyCommand(playing, { type: "play", now: 1500 })).toBe(playing);
  const paused = applyCommand(playing, { type: "pause", now: 3500 });
  expect(paused.playing).toEqual({ at: 2.5, since: null });
  expect(applyCommand(paused, { type: "pause", now: 4000 })).toBe(paused);
  const again = applyCommand(paused, { type: "play", now: 9000 });
  expect(again.playing).toEqual({ at: 2.5, since: 9000 });
  expect(applyCommand(again, { type: "stop" }).playing).toBeNull();
  expect(applyCommand(film1, { type: "stop" })).toBe(film1);
  expect(applyCommand(film1, { type: "pause", now: 1 })).toBe(film1);
});

test("it stops with another page and when the screen is covered, and never starts again by itself", () => {
  const stops: LiveCommand[] = [
    { type: "next" },
    { type: "black" },
    { type: "clear" },
    { type: "logo" },
    { type: "goLive", deck: film, index: 0 },
    { type: "update", deck: film },
  ];
  for (const command of stops) expect(applyCommand(playing, command).playing).toBeNull();
  const black = applyCommand(playing, { type: "black" });
  expect(applyCommand(black, { type: "black" }).playing).toBeNull();
});

test("nothing plays behind a covered screen or on a page without a video or sound", () => {
  for (const type of ["black", "clear", "logo"] as const) {
    const covered = applyCommand(film1, { type });
    expect(applyCommand(covered, { type: "play", now: 1 })).toBe(covered);
  }
  expect(applyCommand(initialLiveState, { type: "play", now: 1 })).toBe(initialLiveState);
  const last = applyCommand(film1, { type: "goLive", deck: film, index: 2 });
  expect(applyCommand(last, { type: "play", now: 1 })).toBe(last);
  const sound = applyCommand(film1, { type: "next" });
  expect(applyCommand(sound, { type: "play", now: 1 }).playing).not.toBeNull();
});
