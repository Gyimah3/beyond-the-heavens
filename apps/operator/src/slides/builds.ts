import type { Build, PresentationSlide } from "@bth/core";

const withBuilds = (slide: PresentationSlide, builds: Build[]): PresentationSlide => {
  const { builds: _old, ...rest } = slide;
  return builds.length > 0 ? { ...rest, builds } : rest;
};

/** Gives objects an effect. The ones that are chosen together also come together. Null takes it away. */
export function setEffect(
  slide: PresentationSlide,
  ids: string[],
  effect: Build["effect"] | null,
): PresentationSlide {
  const builds = slide.builds ?? [];
  if (effect === null) {
    return withBuilds(
      slide,
      builds.filter(({ object }) => !ids.includes(object)),
    );
  }
  const changed = builds.map((build) =>
    ids.includes(build.object) ? { ...build, effect } : build,
  );
  const added = slide.objects
    .filter(({ id }) => ids.includes(id) && !builds.some(({ object }) => object === id))
    .map(({ id }, index): Build => ({ object: id, effect, ...(index > 0 && { together: true }) }));
  return withBuilds(slide, [...changed, ...added]);
}

export function setFlag(
  slide: PresentationSlide,
  ids: string[],
  flag: "byPoint" | "together",
  on: boolean,
): PresentationSlide {
  const builds = (slide.builds ?? []).map((build) => {
    if (!ids.includes(build.object)) return build;
    const { [flag]: _old, ...rest } = build;
    return on ? { ...rest, [flag]: true as const } : rest;
  });
  return withBuilds(slide, builds);
}

export function moveBuild(slide: PresentationSlide, object: string, by: 1 | -1): PresentationSlide {
  const builds = slide.builds ?? [];
  const from = builds.findIndex((build) => build.object === object);
  const to = from + by;
  if (from < 0 || to < 0 || to >= builds.length) return slide;
  return withBuilds(slide, builds.toSpliced(from, 1).toSpliced(to, 0, builds[from]!));
}
