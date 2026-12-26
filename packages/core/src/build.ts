/** Everything that a child can put in a picture. Drawn by the operator app. */
export const scenePieces = [
  "ark",
  "noah",
  "wife",
  "food",
  "tree",
  "palm",
  "flower",
  "bush",
  "sun",
  "moon",
  "star",
  "raincloud",
  "lightning",
  "rainbow",
  "altar",
  "lion",
  "lamb",
  "elephant",
  "giraffe",
  "donkey",
  "cow",
  "bird",
  "dove",
  "fish",
  "people",
  "mary",
  "joseph",
  "baby",
  "mother",
  "shepherd",
  "angel",
  "wiseman",
  "gift",
  "stable",
] as const;
export type ScenePiece = (typeof scenePieces)[number];

export type Backdrop = "field" | "flood" | "after" | "land" | "sky" | "road" | "night" | "house";

export interface StoryPiece {
  id: number;
  piece: ScenePiece;
  /** Where it stands: the middle of its lower edge. */
  x: number;
  y: number;
  size: number;
  isTurned: boolean;
}

export interface Moment {
  /** The page of the lesson that it tells, from 0. */
  page: number;
  backdrop: Backdrop;
  tray: ScenePiece[];
  /** Without these it is not this part of the story. */
  needs: ScenePiece[];
  /** At least so many kinds from the tray. */
  least?: number;
  /** These come in pairs. */
  inPairs?: boolean;
  /** Goes on with this picture. */
  from?: number;
  /** What is there before the child starts. */
  starts?: { piece: ScenePiece; x: number; y: number }[];
}

export interface BuildStory {
  /** The id of the lesson. */
  lesson: string;
  moments: Moment[];
}

export interface StoryBuild {
  at: number;
  /** One for each moment. Null when it was not opened yet. */
  pictures: (StoryPiece[] | null)[];
  nextId: number;
}

export const SCENE = { width: 1600, height: 900 };
/** More would hide each other. */
export const FULL = 20;
const SMALLEST = 0.5;
const LARGEST = 2;

/** Stories that a child can build. The words come from the lessons. */
export const buildable: BuildStory[] = [
  {
    lesson: "noah",
    moments: [
      {
        page: 1,
        backdrop: "field",
        tray: ["ark", "noah", "wife", "food", "tree", "sun"],
        needs: ["ark", "noah"],
      },
      {
        page: 3,
        backdrop: "field",
        from: 0,
        tray: ["lion", "elephant", "giraffe", "lamb", "donkey", "bird"],
        needs: [],
        least: 2,
        inPairs: true,
      },
      {
        page: 4,
        backdrop: "flood",
        starts: [{ piece: "ark", x: 800, y: 790 }],
        tray: ["raincloud", "lightning", "fish"],
        needs: ["raincloud"],
      },
      {
        page: 7,
        backdrop: "after",
        starts: [{ piece: "ark", x: 420, y: 620 }],
        tray: ["rainbow", "noah", "wife", "dove", "altar", "lion", "elephant", "flower"],
        needs: ["rainbow", "noah"],
      },
    ],
  },
  {
    lesson: "creation",
    moments: [
      {
        page: 2,
        backdrop: "land",
        tray: ["tree", "palm", "bush", "flower"],
        needs: ["tree", "flower"],
      },
      {
        page: 3,
        backdrop: "sky",
        from: 0,
        tray: ["sun", "moon", "star"],
        needs: ["sun", "moon", "star"],
      },
      { page: 4, backdrop: "land", from: 1, tray: ["fish", "bird"], needs: ["fish", "bird"] },
      {
        page: 5,
        backdrop: "land",
        from: 2,
        tray: ["lion", "cow", "elephant", "giraffe", "lamb", "donkey"],
        needs: [],
        least: 2,
      },
      {
        page: 6,
        backdrop: "land",
        from: 3,
        tray: ["people", "flower"],
        needs: ["people"],
      },
    ],
  },
  {
    lesson: "birth",
    moments: [
      {
        page: 1,
        backdrop: "road",
        tray: ["mary", "joseph", "donkey", "palm", "sun"],
        needs: ["mary", "joseph"],
      },
      {
        page: 2,
        backdrop: "night",
        starts: [{ piece: "stable", x: 800, y: 800 }],
        tray: ["baby", "mary", "joseph", "donkey", "cow", "lamb"],
        needs: ["baby", "mary", "joseph"],
      },
      {
        page: 3,
        backdrop: "night",
        tray: ["shepherd", "lamb", "angel", "star"],
        needs: ["shepherd", "lamb", "angel"],
      },
      {
        page: 5,
        backdrop: "night",
        from: 1,
        tray: ["shepherd", "lamb", "star"],
        needs: ["shepherd"],
      },
      {
        page: 7,
        backdrop: "house",
        starts: [{ piece: "mother", x: 1180, y: 800 }],
        tray: ["wiseman", "gift", "joseph", "star"],
        needs: ["wiseman", "gift"],
      },
    ],
  },
];

/** Where each piece lands first: on the ground, in the sky or in the water. */
const lands: Partial<Record<ScenePiece, [x: number, y: number]>> = {
  ark: [980, 640],
  sun: [230, 260],
  moon: [1380, 250],
  star: [800, 190],
  raincloud: [480, 300],
  lightning: [1240, 430],
  rainbow: [860, 560],
  bird: [620, 270],
  dove: [1050, 300],
  angel: [820, 400],
  tree: [250, 640],
  palm: [1330, 650],
  bush: [560, 720],
  flower: [420, 830],
  fish: [1290, 860],
  baby: [800, 790],
  mary: [620, 800],
  joseph: [1000, 800],
  people: [800, 800],
  gift: [900, 850],
  altar: [1150, 780],
};
const onGround: [number, number] = [260, 820];
/** Closer to the edge, half of an animal would be cut off. */
const EDGE = 200;
/** The second, third and fourth of the same kind stand beside the first. */
const besides = [
  [0, 0],
  [170, 20],
  [-150, 30],
  [330, -10],
  [-290, 10],
  [80, -60],
  [-80, 55],
  [240, 60],
] as const;

export const startBuild = (story: BuildStory): StoryBuild =>
  openMoment(story, { at: 0, pictures: story.moments.map(() => null), nextId: 1 }, 0);

/** Opens a picture. The first time it goes on with an earlier one, or with what is there. */
export function openMoment(story: BuildStory, build: StoryBuild, at: number): StoryBuild {
  const moment = story.moments[at];
  if (!moment) return build;
  if (build.pictures[at]) return { ...build, at };
  const before = moment.from === undefined ? [] : (build.pictures[moment.from] ?? []);
  const starts = (moment.starts ?? []).map((start, index) => ({
    ...start,
    id: build.nextId + index,
    size: 1,
    isTurned: false,
  }));
  return {
    at,
    pictures: build.pictures.with(at, [...before, ...starts]),
    nextId: build.nextId + starts.length,
  };
}

/** What the child put in this picture, without what came from an earlier one. */
function added(story: BuildStory, build: StoryBuild): StoryPiece[] {
  const { from } = story.moments[build.at]!;
  const before = new Set(from === undefined ? [] : build.pictures[from]?.map(({ id }) => id));
  return pictureOf(build).filter(({ id }) => !before.has(id));
}

export const pictureOf = (build: StoryBuild): StoryPiece[] => build.pictures[build.at] ?? [];

export function missingIn(story: BuildStory, build: StoryBuild): ScenePiece[] {
  const here = pictureOf(build).map(({ piece }) => piece);
  return story.moments[build.at]!.needs.filter((need) => !here.includes(need));
}

export function isReady(story: BuildStory, build: StoryBuild): boolean {
  const { tray, least = 0 } = story.moments[build.at]!;
  const kinds = new Set(added(story, build).map(({ piece }) => piece));
  const count = tray.filter((piece) => kinds.has(piece)).length;
  return count >= least && missingIn(story, build).length === 0;
}

export function placePiece(story: BuildStory, build: StoryBuild, piece: ScenePiece): StoryBuild {
  const moment = story.moments[build.at]!;
  const picture = pictureOf(build);
  const count = moment.inPairs ? 2 : 1;
  const own = added(story, build);
  // What the story needs always finds room.
  const isNeeded = !isReady(story, build) && !own.some((one) => one.piece === piece);
  if (own.length + count > FULL && !isNeeded) return build;
  const [x, y] = lands[piece] ?? onGround;
  const place = moment.tray.indexOf(piece);
  const alike = picture.filter((one) => one.piece === piece).length;
  const fresh = Array.from({ length: count }, (_, index) => {
    const [right, down] = besides[(alike + index) % besides.length]!;
    // Animals of different kinds do not all stand in one place.
    const aside = lands[piece] ? 0 : (place * 980) / Math.max(1, moment.tray.length - 1);
    return keepInside({
      id: build.nextId + index,
      piece,
      x: within(x + right + aside, EDGE, SCENE.width - EDGE),
      y: y + down - (lands[piece] ? 0 : (place % 2) * 70),
      size: 1,
      isTurned: false,
    });
  });
  return {
    ...build,
    pictures: build.pictures.with(build.at, [...picture, ...fresh]),
    nextId: build.nextId + count,
  };
}

const within = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

const keepInside = (piece: StoryPiece): StoryPiece => ({
  ...piece,
  x: within(piece.x, 0, SCENE.width),
  y: within(piece.y, 60, SCENE.height),
  size: within(piece.size, SMALLEST, LARGEST),
});

type Change = Partial<Pick<StoryPiece, "x" | "y" | "size" | "isTurned">>;

export const changePiece = (build: StoryBuild, id: number, change: Change): StoryBuild => ({
  ...build,
  pictures: build.pictures.with(
    build.at,
    pictureOf(build).map((one) => (one.id === id ? keepInside({ ...one, ...change }) : one)),
  ),
});

export const takeAway = (build: StoryBuild, id: number): StoryBuild => ({
  ...build,
  pictures: build.pictures.with(
    build.at,
    pictureOf(build).filter((one) => one.id !== id),
  ),
});
