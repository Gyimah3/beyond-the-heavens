import type { Transition } from "../slides/model";
import type { Page } from "../slides/page";

const kinds = {
  fade: "<p:fade/>",
  push: '<p:push dir="l"/>',
  wipe: '<p:wipe dir="l"/>',
  cover: '<p:cover dir="l"/>',
  zoom: '<p:zoom dir="in"/>',
};

export function transitionXml({ kind, time }: Transition): string {
  if (kind === "none") return "";
  const speed = time > 0.85 ? "slow" : time > 0.55 ? "med" : "fast";
  return `<p:transition spd="${speed}">${kinds[kind]}</p:transition>`;
}

interface Target {
  shape: number;
  /** Which of its paragraphs. Without it, all of the shape. */
  line?: number;
  effect: "appear" | "fade";
  /** It has words, which the file wants to know separately. */
  hasWords: boolean;
}

/** What appears with each press of Next. */
function targetsOf(page: Page, shapes: Map<string, number>): Target[][] {
  const steps = Array.from({ length: page.steps }, (): Target[] => []);
  for (const object of page.objects) {
    const shape = shapes.get(object.id);
    if (!shape || !object.step) continue;
    const { step, effect = "appear" } = object;
    const lines = object.kind === "box" ? (object.text?.paragraphs ?? []) : [];
    const hasWords = object.kind === "box";
    if (!lines.some((line) => line.step !== undefined)) {
      steps[step - 1]?.push({ shape, effect, hasWords });
      continue;
    }
    for (const [line, { step: own = step }] of lines.entries()) {
      steps[own - 1]?.push({ shape, line, effect, hasWords });
    }
  }
  return steps.filter((step) => step.length > 0);
}

export function timingXml(page: Page, shapes: Map<string, number>): string {
  const steps = targetsOf(page, shapes);
  if (steps.length === 0) return "";
  let last = 2;
  const id = () => (last += 1);
  const start = (delay: string) => `<p:stCondLst><p:cond delay="${delay}"/></p:stCondLst>`;
  const effectXml = ({ shape, line, effect, hasWords }: Target, index: number) => {
    const part = line === undefined ? "" : `<p:txEl><p:pRg st="${line}" end="${line}"/></p:txEl>`;
    const target = `<p:tgtEl><p:spTgt spid="${shape}">${part}</p:spTgt></p:tgtEl>`;
    const kind = `presetID="${effect === "appear" ? 1 : 10}" presetClass="entr" presetSubtype="0"`;
    const fade =
      effect === "fade"
        ? `<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="${id()}" dur="600"/>${target}</p:cBhvr></p:animEffect>`
        : "";
    return (
      `<p:par><p:cTn id="${id()}" ${kind} fill="hold"${hasWords ? ' grpId="0"' : ""} nodeType="${index === 0 ? "clickEffect" : "withEffect"}">${start("0")}<p:childTnLst>` +
      `<p:set><p:cBhvr><p:cTn id="${id()}" dur="1" fill="hold">${start("0")}</p:cTn>${target}` +
      `<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>${fade}</p:childTnLst></p:cTn></p:par>`
    );
  };
  const stepXml = (targets: Target[]) =>
    `<p:par><p:cTn id="${id()}" fill="hold">${start("indefinite")}<p:childTnLst><p:par><p:cTn id="${id()}" fill="hold">${start("0")}` +
    `<p:childTnLst>${targets.map(effectXml).join("")}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  const turn = (name: string, event: string) =>
    `<p:${name}><p:cond evt="${event}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:${name}>`;
  const words = new Map(
    steps
      .flat()
      .filter(({ hasWords }) => hasWords)
      .map(({ shape, line }) => [shape, line !== undefined]),
  );
  const list = [...words].map(
    ([shape, byLine]) => `<p:bldP spid="${shape}" grpId="0"${byLine ? ' build="p"' : ""}/>`,
  );
  return (
    '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>' +
    `<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${steps.map(stepXml).join("")}</p:childTnLst></p:cTn>` +
    `${turn("prevCondLst", "onPrev")}${turn("nextCondLst", "onNext")}</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst>` +
    `${list.length > 0 ? `<p:bldLst>${list.join("")}</p:bldLst>` : ""}</p:timing>`
  );
}
