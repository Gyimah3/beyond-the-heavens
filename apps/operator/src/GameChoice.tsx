import type { ReactNode } from "react";
import { en } from "@bth/ui";

/** The ways a class can play every quiz. */
export type Way = "teams" | "run" | "trip";
const ways: Way[] = ["teams", "run", "trip"];

const child = (x: number, y: number, robe: string, legs = "M-6 0v12M6 0v12") => (
  <g transform={`translate(${x} ${y})`}>
    <path d={legs} stroke="#2b2540" strokeWidth="4" strokeLinecap="round" />
    <path d="M-12 2q2-30 12-30t12 30Z" fill={robe} />
    <circle cy="-34" r="10" fill="#8a5a34" />
  </g>
);

/** Drawn for this app, in the colours that the class sees. */
const pictures: Record<Way, ReactNode> = {
  teams: (
    <>
      <path d="M0 0h240v110H0Z" fill="#1b45a8" />
      <path d="M0 88h240v22H0Z" fill="#12307a" />
      <path d="M98 18h44v22q0 24-22 26-22-2-22-26Z" fill="#f4bd3f" />
      <path
        d="M98 24H84q0 20 16 22m42-22h14q0 20-16 22"
        fill="none"
        stroke="#f4bd3f"
        strokeWidth="6"
      />
      <path d="M116 64h8v14h-8Zm-12 14h32v10h-32Z" fill="#c98f35" />
      {child(32, 78, "#b3261e")}
      {child(62, 78, "#b3261e")}
      {child(178, 78, "#6a35c9")}
      {child(208, 78, "#6a35c9")}
    </>
  ),
  run: (
    <>
      <path d="M0 0h240v110H0Z" fill="#e9b872" />
      {[
        ["A", 0, 0, "#b3261e", "#fff"],
        ["B", 196, 0, "#f4bd3f", "#0d1c40"],
        ["C", 0, 70, "#6a35c9", "#fff"],
        ["D", 196, 70, "#17692f", "#fff"],
      ].map(([letter, x, y, back, ink]) => (
        <g key={letter} transform={`translate(${x} ${y})`}>
          <path d="M0 0h44v40H0Z" fill={`${back}`} />
          <text x="22" y="29" textAnchor="middle" fontSize="26" fontWeight="800" fill={`${ink}`}>
            {letter}
          </text>
        </g>
      ))}
      {child(82, 66, "#1b45a8", "M-4 0l-12 10M4 0l12 8")}
      {child(122, 82, "#fff", "M-4 0l-12 10M4 0l12 8")}
      {child(162, 64, "#b3261e", "M-4 0l-12 10M4 0l12 8")}
    </>
  ),
  trip: (
    <>
      <path d="M0 0h240v110H0Z" fill="#ffd9a0" />
      <circle cx="206" cy="24" r="13" fill="#fff3c4" />
      <path d="M0 78 40 24l40 54Z" fill="#f0c36b" />
      <path d="m40 24 40 54H58Z" fill="#c98f35" />
      <path d="m108 78 32-46 14 14 26 32Z" fill="#8d6a52" />
      <path d="M176 78q30-26 64-10v12h-64Z" fill="#62b04f" />
      <path d="M0 78h240v32H0Z" fill="#d79a4e" />
      <path d="M186 78h54v32h-64Z" fill="#4e9a3f" />
      <path
        d="M16 102h214"
        stroke="#fff"
        strokeWidth="4"
        strokeDasharray="1 13"
        strokeLinecap="round"
      />
      {child(74, 82, "#b3261e")}
      {child(100, 82, "#1b45a8")}
      {child(126, 82, "#6a35c9")}
    </>
  ),
};

/** The same three cards wherever a class starts to play. */
export function GameChoice({ way, onWay }: { way: Way; onWay: (way: Way) => void }) {
  return (
    <fieldset aria-label={en.howYouPlay} className="ways">
      {ways.map((one) => (
        <button key={one} type="button" aria-pressed={way === one} onClick={() => onWay(one)}>
          <svg viewBox="0 0 240 110" aria-hidden="true">
            {pictures[one]}
          </svg>
          <b>{en.waysToPlay[one].name}</b>
          <span>{en.waysToPlay[one].about}</span>
        </button>
      ))}
    </fieldset>
  );
}
