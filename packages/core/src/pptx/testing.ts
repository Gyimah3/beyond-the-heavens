import { writeZip } from "./zip";

const spaces =
  'xmlns:a="a" xmlns:r="r" xmlns:p="p" xmlns:p14="p14" xmlns:mc="mc" xmlns:dgm="dgm" xmlns:dsp="dsp"';
const kinds = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

const relations = (list: Record<string, [type: string, target: string]>) =>
  `<Relationships>${Object.entries(list)
    .map(([id, [type, target]]) => {
      const outside = /^https?:/.test(target) ? ' TargetMode="External"' : "";
      return `<Relationship Id="${id}" Type="${kinds}/${type}" Target="${target}"${outside}/>`;
    })
    .join("")}</Relationships>`;

const tree = (shapes: string, before = "") =>
  `<p:cSld>${before}<p:spTree><p:nvGrpSpPr/><p:grpSpPr/>${shapes}</p:spTree></p:cSld>`;

export const at = (x: number, y: number, width: number, height: number, more = "") =>
  `<a:xfrm ${more}><a:off x="${x * 12_700}" y="${y * 12_700}"/><a:ext cx="${width * 12_700}" cy="${height * 12_700}"/></a:xfrm>`;

interface ShapeParts {
  id?: number;
  place?: string;
  properties?: string;
  style?: string;
  body?: string;
  text?: string;
}

/** A shape or a placeholder, as PowerPoint writes it. */
export const shape = ({
  id = 2,
  place = "",
  properties = "",
  style = "",
  body = "",
  text,
}: ShapeParts) =>
  `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Shape ${id}"/><p:cNvSpPr/><p:nvPr>${place}</p:nvPr></p:nvSpPr>` +
  `<p:spPr>${properties}</p:spPr>${style && `<p:style>${style}</p:style>`}` +
  `<p:txBody>${body || "<a:bodyPr/>"}${text ?? ""}</p:txBody></p:sp>`;

export const line = (text: string, properties = "", paragraph = "") =>
  `<a:p>${paragraph}<a:r><a:rPr ${properties}/><a:t>${text}</a:t></a:r></a:p>`;

export interface TestSlide {
  shapes?: string;
  /** Comes before the shapes, for example a background. */
  before?: string;
  after?: string;
  attributes?: string;
  relations?: Record<string, [string, string]>;
  notes?: string;
}

const levels = (size: number, more = "", font = "+mn-lt") =>
  `<a:lvl1pPr algn="l">${more}<a:defRPr sz="${size}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="${font}"/></a:defRPr></a:lvl1pPr>` +
  `<a:lvl2pPr lvl="1"><a:buChar char="-"/><a:defRPr sz="${size - 400}"/></a:lvl2pPr>`;

export const layoutXml = (type: string, shapes: string, before = "", after = "") =>
  `<p:sldLayout ${spaces} type="${type}">${tree(shapes, before)}${after}</p:sldLayout>`;

export const contentLayout = layoutXml(
  "obj",
  shape({ id: 2, place: '<p:ph type="title"/>', properties: at(60, 20, 840, 90) }) +
    shape({ id: 3, place: '<p:ph idx="1"/>', properties: at(60, 130, 840, 360) }),
);

const master = `<p:sldMaster ${spaces}>${tree(
  shape({
    id: 2,
    place: '<p:ph type="title"/>',
    properties: at(50, 10, 860, 100),
    body: '<a:bodyPr anchor="ctr"><a:normAutofit/></a:bodyPr>',
  }) +
    shape({ id: 3, place: '<p:ph type="body" idx="1"/>', properties: at(50, 120, 860, 380) }) +
    shape({
      id: 9,
      properties: `${at(0, 500, 960, 40)}<a:prstGeom prst="rect"/><a:solidFill><a:schemeClr val="accent2"/></a:solidFill>`,
    }),
  '<p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill></p:bgPr></p:bg>',
)}<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>
<p:txStyles><p:titleStyle>${levels(4400, "", "+mj-lt")}</p:titleStyle><p:bodyStyle>${levels(2800, '<a:spcBef><a:spcPct val="20000"/></a:spcBef><a:buChar char="•"/>')}</p:bodyStyle><p:otherStyle>${levels(1800)}</p:otherStyle></p:txStyles></p:sldMaster>`;

const color = (name: string, hex: string) => `<a:${name}><a:srgbClr val="${hex}"/></a:${name}>`;
const theme = `<a:theme ${spaces}><a:themeElements><a:clrScheme>
<a:dk1><a:sysClr val="windowText" lastClr="101010"/></a:dk1>${color("lt1", "FFFFFF")}${color("dk2", "1F497D")}${color("lt2", "EEECE1")}${color("accent1", "4F81BD")}${color("accent2", "C0504D")}${color("accent3", "9BBB59")}${color("accent4", "8064A2")}${color("accent5", "4BACC6")}${color("accent6", "F79646")}${color("hlink", "0000FF")}${color("folHlink", "800080")}
</a:clrScheme><a:fontScheme><a:majorFont><a:latin typeface="Cambria"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme>
<a:fmtScheme><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill><a:gsLst><a:gs pos="100000"><a:schemeClr val="phClr"><a:shade val="50000"/></a:schemeClr></a:gs><a:gs pos="0"><a:schemeClr val="phClr"/></a:gs></a:gsLst><a:lin ang="5400000"/></a:gradFill></a:fillStyleLst>
<a:lnStyleLst><a:ln w="25400"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst>
<a:effectStyleLst><a:effectStyle><a:effectLst><a:outerShdw/></a:effectLst></a:effectStyle></a:effectStyleLst>
<a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:gradFill><a:gsLst><a:gs pos="0"><a:schemeClr val="phClr"/></a:gs><a:gs pos="100000"><a:srgbClr val="000000"/></a:gs></a:gsLst></a:gradFill></a:bgFillStyleLst></a:fmtScheme>
</a:themeElements></a:theme>`;

interface TestFile {
  slides: TestSlide[];
  layout?: string;
  /** Written over what is there. An empty text leaves a part out. */
  parts?: Record<string, string | Uint8Array<ArrayBuffer>>;
}

/** The parts of a small presentation, to change them before they are packed. */
export function partsOf({ slides, layout = contentLayout, parts = {} }: TestFile) {
  const files: Record<string, string | Uint8Array<ArrayBuffer>> = {
    "[Content_Types].xml": "<Types/>",
    "_rels/.rels": relations({ rId1: ["officeDocument", "ppt/presentation.xml"] }),
    "ppt/presentation.xml": `<p:presentation ${spaces}><p:sldIdLst>${slides
      .map((_, index) => `<p:sldId id="${256 + index}" r:id="s${index + 1}"/>`)
      .join("")}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
    "ppt/_rels/presentation.xml.rels": relations({
      m: ["slideMaster", "slideMasters/slideMaster1.xml"],
      t: ["tableStyles", "tableStyles.xml"],
      ...Object.fromEntries(
        slides.map((_, index) => [`s${index + 1}`, ["slide", `slides/slide${index + 1}.xml`]]),
      ),
    }),
    "ppt/tableStyles.xml": `<a:tblStyleLst ${spaces}><a:tblStyle styleId="{1}"><a:wholeTbl><a:tcTxStyle><a:schemeClr val="dk1"/></a:tcTxStyle><a:tcStyle><a:fill><a:solidFill><a:srgbClr val="EEEEEE"/></a:solidFill></a:fill></a:tcStyle></a:wholeTbl><a:band1H><a:tcStyle><a:fill><a:solidFill><a:srgbClr val="DDDDDD"/></a:solidFill></a:fill></a:tcStyle></a:band1H><a:firstRow><a:tcTxStyle b="on"><a:schemeClr val="lt1"/></a:tcTxStyle><a:tcStyle><a:fill><a:solidFill><a:schemeClr val="accent1"/></a:solidFill></a:fill></a:tcStyle></a:firstRow></a:tblStyle></a:tblStyleLst>`,
    "ppt/slideMasters/slideMaster1.xml": master,
    "ppt/slideMasters/_rels/slideMaster1.xml.rels": relations({
      l: ["slideLayout", "../slideLayouts/slideLayout1.xml"],
      t: ["theme", "../theme/theme1.xml"],
    }),
    "ppt/slideLayouts/slideLayout1.xml": layout,
    "ppt/slideLayouts/_rels/slideLayout1.xml.rels": relations({
      m: ["slideMaster", "../slideMasters/slideMaster1.xml"],
    }),
    "ppt/theme/theme1.xml": theme,
  };
  for (const [index, slide] of slides.entries()) {
    const { shapes = "", before = "", after = "", attributes = "", notes } = slide;
    const name = `slide${index + 1}.xml`;
    files[`ppt/slides/${name}`] =
      `<p:sld ${spaces} ${attributes}>${tree(shapes, before)}${after}</p:sld>`;
    files[`ppt/slides/_rels/${name}.rels`] = relations({
      layout: ["slideLayout", "../slideLayouts/slideLayout1.xml"],
      ...(notes !== undefined && { notes: ["notesSlide", `../notesSlides/${name}`] }),
      ...slide.relations,
    });
    if (notes !== undefined) {
      files[`ppt/notesSlides/${name}`] = `<p:notes ${spaces}>${tree(
        shape({ place: '<p:ph type="sldNum"/>', text: line("7") }) +
          shape({ place: '<p:ph type="body"/>', text: notes }),
      )}</p:notes>`;
    }
  }
  return { ...files, ...parts };
}

export const fileOf = async (file: TestFile) => new Blob([await writeZip(partsOf(file))]);
