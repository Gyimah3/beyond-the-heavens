import type { CSSProperties } from "react";
import type { Road as Travelled } from "@bth/core";
import { en } from "./en";

const START = 130;
const END = 1470;
const GROUND = 158;

/** The nearest place. The places have the same distance from each other. */
function placeOnRoad({ at, length }: Travelled): number {
  const last = en.roadPlaces.length - 1;
  if (at >= length) return last;
  return Math.min(Math.round((at * last) / length), last - 1);
}

const stepAt = (step: number, length: number) =>
  START + ((END - START) * step) / Math.max(length, 1);

/** From Egypt to the Promised Land, drawn for this app. A tall one also has a sky. */
export function Road({ road, tall = false }: { road: Travelled; tall?: boolean }) {
  const { at, length } = road;
  const place = en.roadPlaces[placeOnRoad(road)]!;
  return (
    <div className="road" data-testid="road" data-at={at} data-length={length} data-tall={tall}>
      <p>
        <strong>{place.name}</strong> <span>{place.about}</span> <cite>{place.verse}</cite>
      </p>
      <svg viewBox={tall ? "0 -150 1600 340" : "0 0 1600 190"} aria-hidden="true">
        <defs>
          <linearGradient id="road-sky" x2="0" y2="1">
            <stop offset="0" stopColor="#3d6fd0" />
            <stop offset="0.7" stopColor="#ffd9a0" />
          </linearGradient>
        </defs>
        <rect y={tall ? -150 : 0} width="1600" height={tall ? 340 : 190} fill="url(#road-sky)" />
        <circle cx="1470" cy={tall ? -40 : 30} r={tall ? 52 : 26} fill="#fff3c4" />
        <path d="M0 120q200-60 420-10t420-14 420 6 340-26v114H0Z" fill="#e9b872" />
        <Places />
        <path d="M0 146h1600v44H0Z" fill="#d79a4e" />
        <path d="M1165 146h74l18 44h-110Z" fill="#2f7fd6" />
        <path d="M1174 160h58M1168 176h72" stroke="#bfe0ff" strokeWidth="4" />
        <path d="M1320 146h280v44h-296Z" fill="#4e9a3f" />
        {Array.from({ length: length + 1 }, (_, step) => (
          <circle
            key={step}
            cx={stepAt(step, length)}
            cy="178"
            r="6"
            fill={step <= at ? "#fff" : "#6b4214"}
          />
        ))}
        <g
          className="road-class"
          style={{ transform: `translateX(${stepAt(at, length)}px)` } as CSSProperties}
        >
          <Walker x={-44} size={0.8} robe="#b3261e" />
          <Walker x={-16} size={1.1} robe="#1b45a8" staff />
          <Walker x={16} size={0.7} robe="#6a35c9" />
          <Walker x={42} size={0.9} robe="#fff" />
        </g>
      </svg>
    </div>
  );
}

function Walker({ x, size, robe, staff }: { x: number; size: number; robe: string; staff?: true }) {
  return (
    <g transform={`translate(${x} ${GROUND + 10}) scale(${size})`}>
      {staff && <path d="M20 0v-66" stroke="#5b3512" strokeWidth="4" strokeLinecap="round" />}
      <path d="M-15 0q2-46 15-46t15 46Z" fill={robe} stroke="#2b2540" strokeWidth="2.5" />
      <circle cy="-52" r="12" fill="#8a5a34" stroke="#2b2540" strokeWidth="2.5" />
      <path d="M-13-52q1-15 13-15t13 15q-13-8-26 0Z" fill="#f8efd9" />
    </g>
  );
}

function Places() {
  return (
    <>
      {/* Egypt */}
      <path d="M10 146 96 36l86 110Z" fill="#f0c36b" />
      <path d="m96 36 86 110h-50Z" fill="#c98f35" />
      <path d="M150 146l54-68 54 68Z" fill="#f0c36b" />
      <path d="m204 78 54 68h-32Z" fill="#c98f35" />
      {/* The sea stands on both sides */}
      <path d="M300 146V70q14-26 34-8t30 4q-6 40 8 80Z" fill="#2f7fd6" />
      <path d="M496 146V70q-14-26-34-8t-30 4q6 40-8 80Z" fill="#2f7fd6" />
      <path
        d="M312 96q16-12 40 0M310 122q18-12 46 0M484 96q-16-12-40 0M486 122q-18-12-46 0"
        fill="none"
        stroke="#bfe0ff"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Tents, and bread on the ground */}
      <path d="m586 146 44-62 44 62Z" fill="#fff6e0" />
      <path d="m630 84 14 62h-28Z" fill="#8a5a34" />
      <path d="m672 146 36-50 36 50Z" fill="#f3dcae" />
      <path d="m708 96 12 50h-24Z" fill="#8a5a34" />
      <g fill="#fff">
        {[560, 578, 684, 752, 770, 790].map((x, at) => (
          <circle key={x} cx={x} cy={138 - (at % 2) * 9} r="6" />
        ))}
      </g>
      {/* The mountain with the two stones */}
      <path d="M810 146 900 26l36 34 30-20 92 106Z" fill="#8d6a52" />
      <path d="m900 26 36 34-22 86h-104Z" fill="#a98468" />
      <g fill="#eceff6" stroke="#4d556b" strokeWidth="3">
        <path d="M908 122V94q11-14 22 0v28ZM934 122V94q11-14 22 0v28Z" />
      </g>
      <path d="M914 100h10m-10 9h10m16-9h10m-10 9h10" stroke="#4d556b" strokeWidth="3" />
      {/* Reeds at the river */}
      <path
        d="M1140 146v-46m12 46v-60m110 60v-52m-12 52v-36"
        stroke="#3f7d35"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* A green land with a house, a palm and grapes */}
      <path d="M1300 146q80-70 170-40t130-26v66Z" fill="#62b04f" />
      <path d="M1350 146V96h62v50Z" fill="#fff6e0" />
      <path d="M1374 146v-26h16v26Z" fill="#8a5a34" />
      <path d="M1546 146q8-44 0-76" fill="none" stroke="#8a5a34" strokeWidth="9" />
      <path
        d="M1546 72q-34-22-48 10m48-10q34-22 46 10m-46-10q-10-32-36-26m36 26q10-32 36-26"
        fill="none"
        stroke="#2f7a2c"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <g fill="#7b2fb5">
        {[0, 1, 2, 3, 4, 5].map((grape) => (
          <circle
            key={grape}
            cx={[1440, 1454, 1468, 1447, 1461, 1454][grape]}
            cy={[96, 96, 96, 108, 108, 120][grape]}
            r="8"
          />
        ))}
      </g>
    </>
  );
}
