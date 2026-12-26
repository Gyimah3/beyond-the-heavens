import type { ReactNode } from "react";
import type { ScenePiece } from "@bth/core";

const dark = "#2b2540";
const wood = "#a8672f";
const line = {
  stroke: dark,
  strokeWidth: 5,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

interface PersonProps {
  robe: string;
  over: string;
  skin?: string;
  /** Colour of the beard. */
  beard?: string;
  cloth: string;
  children?: ReactNode;
}

/** Somebody of the Bible, 170 wide and 330 high. */
const Person = ({ robe, over, skin = "#9a6540", beard, cloth, children }: PersonProps) => (
  <>
    <path d="M57 314h22v10H50ZM92 314h22l8 10H92Z" fill="#6b4024" {...line} />
    <path d="M85 112q-42 0-50 62L22 316h126L135 174q-8-62-50-62Z" fill={robe} {...line} />
    <path
      d="M50 134q-22 60-28 182h42q-4-110 8-196ZM120 134q22 60 28 182h-42q4-110-8-196Z"
      fill={over}
      {...line}
    />
    <path d="M60 222h50" {...line} stroke="#f4bd3f" strokeWidth="9" />
    <circle cx="85" cy="72" r="38" fill={skin} {...line} />
    {beard && <path d="M49 74q2 58 36 58t36-58q-10 22-36 20-26 2-36-20Z" fill={beard} {...line} />}
    <path
      d="M42 84Q30 22 85 20t43 64q2 26 8 40-22-8-20-54-31-22-62 0 2 46-20 54 6-14 8-40Z"
      fill={cloth}
      {...line}
    />
    <path d="M52 52q33-18 66 0" fill="none" {...line} stroke="#f4bd3f" />
    <g fill={dark}>
      <circle cx="72" cy="74" r="4.5" />
      <circle cx="98" cy="74" r="4.5" />
    </g>
    <path d="M75 91q10 8 20 0" fill="none" {...line} strokeWidth="4" />
    {children}
  </>
);

const hand = (x: number, y: number) => <circle cx={x} cy={y} r="11" fill="#9a6540" {...line} />;

const legs = (color: string, places: number[], top: number, height: number, width = 24) =>
  places.map((x) => (
    <rect key={x} x={x} y={top} width={width} height={height} rx="8" fill={color} {...line} />
  ));

interface Drawing {
  width: number;
  height: number;
  art: ReactNode;
}

/** Drawn for this app. Each stands on its lower edge. */
export const drawings: Record<ScenePiece, Drawing> = {
  ark: {
    width: 640,
    height: 380,
    art: (
      <>
        <path d="M150 180V96h340v84Z" fill="#c98a45" {...line} />
        <path d="M120 100 190 30h260l70 70Z" fill="#7c4a22" {...line} />
        <g fill="#4a2a14" {...line}>
          <rect x="190" y="118" width="46" height="40" rx="6" />
          <rect x="297" y="118" width="46" height="40" rx="6" />
          <rect x="404" y="118" width="46" height="40" rx="6" />
        </g>
        <path d="M14 172h612q-20 150-116 200H130Q34 322 14 172Z" fill={wood} {...line} />
        <path d="M26 226h588M50 278h540M88 330h464" fill="none" {...line} stroke="#7c4a22" />
        <path d="M278 372V262q42-40 84 0v110Z" fill="#5b3216" {...line} />
      </>
    ),
  },
  noah: {
    width: 190,
    height: 330,
    art: (
      <Person robe="#b3402e" over="#8c2a22" beard="#f4f1ea" cloth="#f8efd9">
        <path d="M168 128v196" {...line} stroke="#5b3512" strokeWidth="9" />
        {hand(162, 196)}
      </Person>
    ),
  },
  wife: {
    width: 170,
    height: 330,
    art: <Person robe="#3c8d7d" over="#27695d" cloth="#e7b04a" />,
  },
  food: {
    width: 180,
    height: 130,
    art: (
      <>
        <g {...line}>
          <circle cx="54" cy="46" r="22" fill="#cf3b2e" />
          <circle cx="96" cy="36" r="24" fill="#f0a030" />
          <circle cx="132" cy="48" r="20" fill="#7a4bb0" />
          <path d="M70 44q26-22 50 2" fill="#f3d98b" />
        </g>
        <path d="M14 56h152l-18 68H32Z" fill="#d79a4e" {...line} />
        <path
          d="M22 80h136M28 102h124M62 58l8 64M118 58l-8 64"
          fill="none"
          {...line}
          stroke="#8a5521"
          strokeWidth="4"
        />
      </>
    ),
  },
  tree: {
    width: 260,
    height: 360,
    art: (
      <>
        <path d="M112 352q10-90 0-150h36q-10 60 0 150Z" fill="#7c4a22" {...line} />
        <path
          d="M130 14q58 0 66 50 54 12 48 68-6 62-70 60-44 40-88 0-64 2-70-60-6-56 48-68 8-50 66-50Z"
          fill="#4e9a3f"
          {...line}
        />
        <g fill="#cf3b2e">
          <circle cx="84" cy="96" r="12" />
          <circle cx="150" cy="70" r="12" />
          <circle cx="188" cy="134" r="12" />
          <circle cx="118" cy="156" r="12" />
        </g>
      </>
    ),
  },
  palm: {
    width: 280,
    height: 400,
    art: (
      <>
        <path d="M126 392q-18-150 10-270h22q-12 130 6 270Z" fill="#a8672f" {...line} />
        <g fill="#3f8f45" {...line}>
          <path d="M146 122Q70 40 10 126q70-28 136-4ZM146 122q76-82 126 4-60-28-126-4Z" />
          <path d="M146 122Q100 10 40 40q66 14 106 82ZM146 122q46-112 106-82-66 14-106 82Z" />
          <path d="M146 122Q60 110 48 206q40-60 98-84ZM146 122q86-12 98 84-40-60-98-84Z" />
        </g>
        <g fill="#7c4a22" {...line}>
          <circle cx="132" cy="134" r="13" />
          <circle cx="160" cy="136" r="13" />
        </g>
      </>
    ),
  },
  flower: {
    width: 110,
    height: 150,
    art: (
      <>
        <path d="M55 146V70" {...line} stroke="#3f8f45" strokeWidth="9" />
        <path
          d="M55 122q-34-4-38-34 34 2 38 34ZM55 110q30-6 34-32-32 4-34 32Z"
          fill="#4e9a3f"
          {...line}
        />
        <g fill="#f08bb4" {...line}>
          {[0, 72, 144, 216, 288].map((turn) => (
            <circle key={turn} cx="55" cy="24" r="17" transform={`rotate(${turn} 55 46)`} />
          ))}
        </g>
        <circle cx="55" cy="46" r="14" fill="#ffd06a" {...line} />
      </>
    ),
  },
  bush: {
    width: 240,
    height: 140,
    art: (
      <>
        <path
          d="M20 134Q-6 78 48 72 56 18 114 26q50-22 76 32 50 2 40 76Z"
          fill="#5fae4c"
          {...line}
        />
        <g fill="#7a4bb0">
          {[
            [70, 82],
            [108, 60],
            [150, 84],
            [188, 104],
            [100, 108],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="9" />
          ))}
        </g>
      </>
    ),
  },
  sun: {
    width: 220,
    height: 220,
    art: (
      <>
        <g stroke="#ffd06a" strokeWidth="12" strokeLinecap="round">
          {Array.from({ length: 12 }, (_, ray) => (
            <path key={ray} d="M110 8v24" transform={`rotate(${ray * 30} 110 110)`} />
          ))}
        </g>
        <circle cx="110" cy="110" r="66" fill="#ffc933" {...line} />
      </>
    ),
  },
  moon: {
    width: 150,
    height: 170,
    art: <path d="M104 14A74 74 0 1 0 136 128 62 62 0 0 1 104 14Z" fill="#f6efcf" {...line} />,
  },
  star: {
    width: 110,
    height: 110,
    art: (
      <path d="m55 6 14 34 36 3-27 24 8 36-31-19-31 19 8-36L5 43l36-3Z" fill="#ffe27a" {...line} />
    ),
  },
  raincloud: {
    width: 300,
    height: 230,
    art: (
      <>
        <path
          d="M58 136q-50-2-46-48 6-40 52-36 18-46 72-42 48 2 60 44 60-10 84 34 14 46-40 48Z"
          fill="#7887ad"
          {...line}
        />
        <path
          d="M70 158l-14 34M122 158l-22 58M176 158l-14 34M228 158l-22 58"
          {...line}
          stroke="#9fd0ff"
          strokeWidth="9"
        />
      </>
    ),
  },
  lightning: {
    width: 120,
    height: 230,
    art: <path d="M70 6 14 118h38l-20 106L108 90H68l24-84Z" fill="#ffd94a" {...line} />,
  },
  rainbow: {
    width: 900,
    height: 460,
    art: (
      <g fill="none" strokeWidth="32">
        {["#e2473c", "#f39a35", "#ffd94a", "#57b053", "#3f86e0", "#8a55c9"].map((color, band) => (
          <path
            key={color}
            d={`M${24 + band * 32} 460a${426 - band * 32} ${426 - band * 32} 0 0 1 ${852 - band * 64} 0`}
            stroke={color}
          />
        ))}
      </g>
    ),
  },
  altar: {
    width: 220,
    height: 210,
    art: (
      <>
        <path
          d="M110 4q44 44 20 82H88Q66 52 96 40q2 16 12 16 10-22 2-52Z"
          fill="#f39a35"
          {...line}
        />
        <path d="M110 40q20 26 8 46H98q-8-22 12-46Z" fill="#ffe27a" />
        <g fill="#b9b3a8" {...line}>
          <rect x="24" y="86" width="172" height="34" rx="10" />
          <rect x="36" y="120" width="70" height="40" rx="10" />
          <rect x="106" y="120" width="78" height="40" rx="10" />
          <rect x="30" y="160" width="88" height="44" rx="10" />
          <rect x="118" y="160" width="74" height="44" rx="10" />
        </g>
      </>
    ),
  },
  lion: {
    width: 290,
    height: 210,
    art: (
      <>
        <path d="M250 96q40-20 22-62" fill="none" {...line} strokeWidth="9" />
        <circle cx="270" cy="30" r="13" fill="#c8741d" {...line} />
        {legs("#e5a93a", [104, 134, 214, 240], 138, 66)}
        <rect x="92" y="76" width="176" height="86" rx="42" fill="#f6bd4a" {...line} />
        <g fill="#c8741d" {...line}>
          {Array.from({ length: 11 }, (_, tuft) => (
            <circle key={tuft} cx="80" cy="34" r="17" transform={`rotate(${tuft * 32.7} 80 86)`} />
          ))}
        </g>
        <circle cx="80" cy="86" r="48" fill="#f6bd4a" {...line} />
        <ellipse cx="80" cy="104" rx="24" ry="17" fill="#fde6b4" />
        <g fill={dark}>
          <circle cx="62" cy="78" r="5" />
          <circle cx="98" cy="78" r="5" />
          <path d="M70 92h20l-10 11Z" />
        </g>
        <path d="M68 110q12 10 24 0" fill="none" {...line} strokeWidth="4" />
      </>
    ),
  },
  lamb: {
    width: 220,
    height: 160,
    art: (
      <>
        {legs("#6b5a5a", [84, 108, 156, 178], 108, 46, 15)}
        <g fill="#fffdf6" {...line}>
          <path d="M76 110q-26-16-10-42 6-30 40-26 20-22 48-6 34-6 42 24 24 22 2 46-12 22-40 12-24 16-46 0-22 10-36-8Z" />
        </g>
        <path d="M22 62q-14 22-18 30 22 4 34-12Z" fill="#e8b9a4" {...line} />
        <ellipse cx="50" cy="78" rx="28" ry="33" fill="#f6d3c3" {...line} />
        <path d="M24 56q0-26 26-24 28-2 28 24-26-12-54 0Z" fill="#fffdf6" {...line} />
        <g fill={dark}>
          <circle cx="40" cy="74" r="4.5" />
          <circle cx="60" cy="74" r="4.5" />
          <ellipse cx="50" cy="89" rx="5" ry="3.5" />
        </g>
        <path d="M42 98q8 6 16 0" fill="none" {...line} strokeWidth="4" />
      </>
    ),
  },
  elephant: {
    width: 380,
    height: 270,
    art: (
      <>
        <path d="M352 118q22 24 12 62" fill="none" {...line} strokeWidth="8" />
        {legs("#8793ab", [150, 196, 272, 312], 186, 78, 38)}
        <rect x="128" y="50" width="232" height="164" rx="78" fill="#9aa7bf" {...line} />
        <path
          d="M62 128q-34 40-26 92 2 26 28 24 18-2 12-20-14 0-14-14 0-34 40-62Z"
          fill="#9aa7bf"
          {...line}
        />
        <circle cx="112" cy="106" r="66" fill="#9aa7bf" {...line} />
        <path d="M130 52q76-26 78 46 0 64-52 72-32-10-34-60Z" fill="#b8c2d6" {...line} />
        <path d="M66 156q-6 30 20 34 2-20 8-26Z" fill="#fffdf6" {...line} />
        <circle cx="90" cy="96" r="6" fill={dark} />
      </>
    ),
  },
  giraffe: {
    width: 280,
    height: 420,
    art: (
      <>
        {legs("#eec15a", [108, 138, 206, 234], 276, 138, 20)}
        <path d="M262 226q18 26 8 58" fill="none" {...line} strokeWidth="7" />
        <path
          d="M66 74 118 250q8 52 66 52h56q26-6 24-44-4-48-58-50-54-2-68-26L112 62Z"
          fill="#f6cf6b"
          {...line}
        />
        <path d="M74 40 66 12M98 38l6-28" {...line} />
        <g fill={dark}>
          <circle cx="66" cy="11" r="8" />
          <circle cx="104" cy="10" r="8" />
        </g>
        <path d="M110 48q26-14 34 4-14 18-32 12Z" fill="#f6cf6b" {...line} />
        <path
          d="M112 42q12 32-14 46l-56 20q-26 4-28-16 0-14 24-20 14-38 42-40 22-2 32 10Z"
          fill="#f6cf6b"
          {...line}
        />
        <circle cx="74" cy="60" r="5.5" fill={dark} />
        <path d="M24 98q12 4 22-2" fill="none" {...line} strokeWidth="4" />
        <g fill="#b5702a">
          <path d="m106 112 18-6 6 22-16 6ZM120 152l16-4 6 22-16 4ZM132 196l20-6 8 24-18 8ZM172 222l28-2 2 24-24 4ZM214 226l24 6-4 22-22-4ZM160 262l24 2-2 20-20-4ZM204 264l26 2-6 20-20-2Z" />
        </g>
      </>
    ),
  },
  donkey: {
    width: 290,
    height: 240,
    art: (
      <>
        <path d="M258 122q26 22 16 66" fill="none" {...line} strokeWidth="8" />
        {legs("#7e849a", [116, 142, 216, 242], 158, 76, 19)}
        <rect x="102" y="96" width="168" height="86" rx="40" fill="#9298ae" {...line} />
        <path d="M112 174Q72 140 74 78l48-14q0 40 42 48Z" fill="#9298ae" {...line} />
        <path
          d="M84 62Q66 26 78 4q24 14 22 54ZM108 58q-2-36 18-52 16 22-2 58Z"
          fill="#9298ae"
          {...line}
        />
        <path
          d="M118 58q-30-16-50 4-30 30-54 56-4 26 24 28 34-8 66-30 26-26 14-58Z"
          fill="#9298ae"
          {...line}
        />
        <path d="M40 92q-20 16-26 26-4 26 24 28 16-4 28-10-24-14-26-44Z" fill="#e8e9f0" {...line} />
        <g fill={dark}>
          <circle cx="78" cy="78" r="5.5" />
          <circle cx="28" cy="120" r="3.5" />
        </g>
      </>
    ),
  },
  cow: {
    width: 320,
    height: 230,
    art: (
      <>
        <path d="M292 90q24 30 10 78" fill="none" {...line} strokeWidth="8" />
        {legs("#fffdf6", [120, 150, 236, 264], 152, 72, 24)}
        <rect x="100" y="64" width="198" height="112" rx="44" fill="#fffdf6" {...line} />
        <path
          d="M150 66q50-4 52 32-16 32-46 20-24-20-6-52ZM236 118q32-14 60 4 0 40-20 50-34-4-40-54Z"
          fill="#8a5233"
        />
        <path
          d="M44 42Q26 34 30 12q24 6 30 26ZM108 42q18-8 14-30-24 6-30 26Z"
          fill="#f3e2b8"
          {...line}
        />
        <path
          d="M36 62Q8 48 4 70q8 20 38 14ZM116 62q28-14 32 8-8 20-38 14Z"
          fill="#8a5233"
          {...line}
        />
        <path d="M40 60q0-26 36-26t36 26q0 50-14 72H54q-14-22-14-72Z" fill="#fffdf6" {...line} />
        <ellipse cx="76" cy="124" rx="34" ry="23" fill="#f3b9ae" {...line} />
        <g fill={dark}>
          <circle cx="60" cy="76" r="5.5" />
          <circle cx="92" cy="76" r="5.5" />
          <circle cx="64" cy="122" r="4" />
          <circle cx="88" cy="122" r="4" />
        </g>
      </>
    ),
  },
  bird: {
    width: 170,
    height: 130,
    art: (
      <>
        <path d="M120 74q34-8 46-30-2 46-34 58Z" fill="#2f69c4" {...line} />
        <path
          d="M22 60q4-34 40-34 28 2 36 26 34 6 34 32-12 36-60 34Q20 116 22 60Z"
          fill="#3f86e0"
          {...line}
        />
        <path d="M24 58 4 68l22 8Z" fill="#f39a35" {...line} />
        <path d="M72 66q30-52 66-60-6 62-44 88-22-2-22-28Z" fill="#7bb1f2" {...line} />
        <circle cx="46" cy="54" r="5.5" fill={dark} />
      </>
    ),
  },
  dove: {
    width: 190,
    height: 140,
    art: (
      <>
        <path d="M134 82q36-8 48-30 0 46-36 60Z" fill="#fff" {...line} />
        <path
          d="M34 66q4-34 40-34 28 2 36 26 34 6 34 32-12 36-60 34Q32 122 34 66Z"
          fill="#fff"
          {...line}
        />
        <path d="M36 66 16 74l22 8Z" fill="#f39a35" {...line} />
        <path d="M84 72q30-56 66-64-6 66-44 92-22-2-22-28Z" fill="#fff" {...line} />
        <path d="M18 76q-10 12-8 34" fill="none" {...line} stroke="#3f8f45" />
        <path d="M12 96q-14-6-10-20 14 4 10 20ZM12 110q16-2 18-16-16 0-18 16Z" fill="#4e9a3f" />
        <circle cx="58" cy="60" r="5.5" fill={dark} />
      </>
    ),
  },
  fish: {
    width: 170,
    height: 110,
    art: (
      <>
        <path d="M122 54 164 16q-12 38 0 78Z" fill="#e0862a" {...line} />
        <path d="M60 18q24-20 44-4l-8 18Z" fill="#e0862a" {...line} />
        <ellipse cx="72" cy="58" rx="64" ry="42" fill="#f7a83b" {...line} />
        <path d="M66 20q22 38 0 76M96 26q16 32 0 62" fill="none" stroke="#fff" strokeWidth="9" />
        <circle cx="36" cy="48" r="6" fill={dark} />
        <path d="M16 70q12 6 22 0" fill="none" {...line} strokeWidth="4" />
      </>
    ),
  },
  people: {
    width: 330,
    height: 330,
    art: (
      <>
        <path
          d="M52 128q-20 60-16 130h106q4-80-14-130ZM202 134q-18 60-12 124h100q4-70-16-124Z"
          fill="#8a5a34"
          {...line}
        />
        <path
          d="M130 172q34 24 70 0"
          fill="none"
          stroke={dark}
          strokeWidth="28"
          strokeLinecap="round"
        />
        <path
          d="M130 172q34 24 70 0"
          fill="none"
          stroke="#8a5a34"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M192 76q-6 100-18 122 26 12 40-10h50q14 22 40 10-12-30-18-122Z"
          fill="#33231d"
          {...line}
        />
        <circle cx="90" cy="82" r="40" fill="#8a5a34" {...line} />
        <circle cx="238" cy="92" r="37" fill="#8a5a34" {...line} />
        <path
          d="M50 78q-4-46 40-46t40 46q-18-24-40-22-22-2-40 22ZM200 92q-8-46 38-48 46 2 38 48-14-26-38-26t-38 26Z"
          fill="#33231d"
          {...line}
        />
        <g fill={dark}>
          <circle cx="76" cy="84" r="4.5" />
          <circle cx="104" cy="84" r="4.5" />
          <circle cx="226" cy="94" r="4.5" />
          <circle cx="250" cy="94" r="4.5" />
        </g>
        <path d="M78 100q12 9 24 0M227 109q11 8 22 0" fill="none" {...line} strokeWidth="4" />
        <path
          d="M10 324q-14-72 36-80 14-50 62-34 30-34 66 0 40-30 70 4 50-6 50 36 40 16 26 74Z"
          fill="#5fae4c"
          {...line}
        />
        <g fill="#f08bb4" {...line} strokeWidth="3">
          {[
            [52, 274],
            [112, 252],
            [168, 286],
            [224, 254],
            [280, 290],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="12" />
          ))}
        </g>
      </>
    ),
  },
  mary: { width: 170, height: 330, art: <Person robe="#4b83d6" over="#2f5fb0" cloth="#f8fafe" /> },
  joseph: {
    width: 190,
    height: 330,
    art: (
      <Person robe="#a8672f" over="#7c4a22" beard="#4a2f22" cloth="#d9c39a">
        <path d="M168 128v196" {...line} stroke="#5b3512" strokeWidth="9" />
        {hand(162, 196)}
      </Person>
    ),
  },
  baby: {
    width: 210,
    height: 170,
    art: (
      <>
        <circle cx="105" cy="66" r="62" fill="#ffdf7a" opacity="0.45" />
        <path
          d="M22 92q14-26 34-10 12-24 34-6 18-20 36 2 20-16 32 8 24-10 30 14Z"
          fill="#f0c94f"
          {...line}
        />
        <path d="M78 92q-4-32 30-34h58q26 6 22 34Z" fill="#fff" {...line} />
        <path d="M118 60l-10 32M146 58l-8 34" {...line} strokeWidth="3" stroke="#b9c6e6" />
        <circle cx="66" cy="66" r="25" fill="#9a6540" {...line} />
        <path
          d="M56 66q4 4 8 0M72 66q4 4 8 0M62 78q6 5 12 0"
          fill="none"
          {...line}
          strokeWidth="3.5"
        />
        <path d="M14 92h182l-26 40H40Z" fill={wood} {...line} />
        <path
          d="M54 132 34 164M156 132l20 32M54 164l102-32M156 164 54 132"
          {...line}
          stroke="#7c4a22"
          strokeWidth="9"
        />
      </>
    ),
  },
  mother: {
    width: 230,
    height: 330,
    art: (
      <>
        <path d="M40 324V170h150v154Z" fill="#7c4a22" {...line} />
        <g transform="translate(30 0)">
          <Person robe="#4b83d6" over="#2f5fb0" cloth="#f8fafe" />
        </g>
        <path d="M84 182q36-24 74 4 20 40-4 66-44 18-74-8-14-36 4-62Z" fill="#fff" {...line} />
        <circle cx="120" cy="162" r="25" fill="#9a6540" {...line} />
        <path d="M95 158q2-24 25-24t25 24q-25-14-50 0Z" fill="#33231d" />
        <g fill={dark}>
          <circle cx="112" cy="163" r="3.5" />
          <circle cx="129" cy="163" r="3.5" />
        </g>
        <path d="M113 173q7 5 14 0" fill="none" {...line} strokeWidth="3.5" />
        {hand(84, 226)}
        {hand(158, 222)}
      </>
    ),
  },
  shepherd: {
    width: 200,
    height: 330,
    art: (
      <Person robe="#c9a86a" over="#8f7440" beard="#5a3a26" cloth="#c4493a">
        <path
          d="M168 324V120q0-44 26-36 18 14-2 32"
          fill="none"
          {...line}
          stroke="#5b3512"
          strokeWidth="9"
        />
        {hand(162, 196)}
      </Person>
    ),
  },
  angel: {
    width: 330,
    height: 350,
    art: (
      <>
        <circle cx="165" cy="150" r="146" fill="#ffdf7a" opacity="0.38" />
        <path
          d="M150 140Q60 10 8 60q4 60 40 82-14 60 30 74 40 0 76-34ZM180 140Q270 10 322 60q-4 60-40 82 14 60-30 74-40 0-76-34Z"
          fill="#fff"
          {...line}
        />
        <g transform="translate(80 14)">
          <path d="M85 112q-42 0-50 62L22 316h126L135 174q-8-62-50-62Z" fill="#fffdf0" {...line} />
          <path d="M58 218h54" {...line} stroke="#f4bd3f" strokeWidth="9" />
          <path
            d="M48 150Q24 120 20 84M122 150q24-30 28-66"
            fill="none"
            stroke={dark}
            strokeWidth="32"
            strokeLinecap="round"
          />
          <path
            d="M48 150Q24 120 20 84M122 150q24-30 28-66"
            fill="none"
            stroke="#fffdf0"
            strokeWidth="22"
            strokeLinecap="round"
          />
          {hand(19, 70)}
          {hand(151, 70)}
          <circle cx="85" cy="72" r="38" fill="#9a6540" {...line} />
          <path d="M45 78q-6-52 40-54 46 2 40 54-10-28-40-28T45 78Z" fill="#4a2f22" {...line} />
          <g fill={dark}>
            <circle cx="72" cy="74" r="4.5" />
            <circle cx="98" cy="74" r="4.5" />
          </g>
          <path d="M73 90q12 10 24 0" fill="none" {...line} strokeWidth="4" />
        </g>
      </>
    ),
  },
  wiseman: {
    width: 200,
    height: 350,
    art: (
      <g transform="translate(0 20)">
        <Person robe="#7a4bb0" over="#55308a" skin="#8a5a34" beard="#3a2a24" cloth="#f3e2b8">
          <path d="M44 48q-8-54 41-56 49 2 41 56-41-18-82 0Z" fill="#e2473c" {...line} />
          <circle cx="85" cy="18" r="9" fill="#ffd94a" {...line} strokeWidth="4" />
          <path d="M126 190h52v36h-52ZM122 176h60v16h-60Z" fill="#ffc933" {...line} />
          {hand(126, 212)}
        </Person>
      </g>
    ),
  },
  gift: {
    width: 130,
    height: 120,
    art: (
      <>
        <path d="M14 52h102v62H14Z" fill="#ffc933" {...line} />
        <path d="M14 52q4-40 51-40t51 40Z" fill="#f0a030" {...line} />
        <rect x="52" y="42" width="26" height="28" rx="5" fill="#e2473c" {...line} />
        <path d="M28 98h74" {...line} stroke="#c98f1d" />
      </>
    ),
  },
  stable: {
    width: 1180,
    height: 640,
    art: (
      <>
        <path d="M110 190h960v444H110Z" fill="#6d4323" />
        <path
          d="M110 280h960M110 370h960M110 460h960M110 550h960"
          stroke="#573318"
          strokeWidth="6"
        />
        <path d="M96 170h44v464H96ZM1040 170h44v464h-44Z" fill="#8a5521" {...line} />
        <path d="M20 200 590 14l570 186-20 44L590 66 40 244Z" fill="#d3a03f" {...line} />
        <path d="M110 634q240-40 480-26t480 26Z" fill="#e0b553" />
      </>
    ),
  },
};
