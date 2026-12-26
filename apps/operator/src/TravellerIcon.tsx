import type { ReactNode } from "react";
import type { Traveller } from "@bth/core";

const dark = "#2b2540";
const eyes = (y = 31, apart = 8) => (
  <g fill={dark}>
    <circle cx={32 - apart} cy={y} r="2.8" />
    <circle cx={32 + apart} cy={y} r="2.8" />
  </g>
);
const smile = (y: number) => (
  <path d={`M27 ${y}q5 5 10 0`} fill="none" stroke={dark} strokeWidth="2.4" strokeLinecap="round" />
);

/** Animals of the Bible, drawn for this app. */
const drawings: Record<Traveller, ReactNode> = {
  lion: (
    <>
      <g fill="#c8741d">
        {Array.from({ length: 12 }, (_, tuft) => (
          <circle key={tuft} cx="32" cy="12" r="7" transform={`rotate(${tuft * 30} 32 33)`} />
        ))}
      </g>
      <circle cx="32" cy="33" r="19" fill="#f6bd4a" />
      <ellipse cx="32" cy="41" rx="9" ry="7" fill="#fde6b4" />
      <path d="M28 36h8l-4 5Z" fill={dark} />
      {eyes(30)}
      {smile(43)}
    </>
  ),
  lamb: (
    <>
      <g fill="#fff">
        {Array.from({ length: 9 }, (_, curl) => (
          <circle key={curl} cx="32" cy="14" r="9" transform={`rotate(${curl * 40} 32 32)`} />
        ))}
        <circle cx="32" cy="32" r="18" />
      </g>
      <g fill="#e8b9a4">
        <ellipse cx="11" cy="33" rx="7" ry="4.5" transform="rotate(-20 11 33)" />
        <ellipse cx="53" cy="33" rx="7" ry="4.5" transform="rotate(20 53 33)" />
        <ellipse cx="32" cy="37" rx="13" ry="15" fill="#f6d3c3" />
      </g>
      {eyes(33, 6)}
      <path d="M29.5 41h5L32 44Z" fill={dark} />
      {smile(45)}
    </>
  ),
  bear: (
    <>
      <g fill="#80502f">
        <circle cx="15" cy="17" r="9" />
        <circle cx="49" cy="17" r="9" />
        <circle cx="32" cy="34" r="23" />
      </g>
      <g fill="#d9a878">
        <circle cx="15" cy="17" r="4.5" />
        <circle cx="49" cy="17" r="4.5" />
        <ellipse cx="32" cy="42" rx="11" ry="9" />
      </g>
      <ellipse cx="32" cy="38" rx="4.5" ry="3" fill={dark} />
      {eyes(30, 9)}
      {smile(43)}
    </>
  ),
  fox: (
    <>
      <path d="M8 7l18 10h12L56 7l-2 27-22 25L10 34Z" fill="#e2662b" strokeLinejoin="round" />
      <path d="M10 34c8-3 16 0 22 11 6-11 14-14 22-11L32 59Z" fill="#fff" />
      <path d="M13 13l8 5-7 7ZM51 13l-8 5 7 7Z" fill={dark} />
      <circle cx="32" cy="55" r="3.5" fill={dark} />
      {eyes(33, 9)}
    </>
  ),
  frog: (
    <>
      <g fill="#4da447">
        <circle cx="18" cy="18" r="10" />
        <circle cx="46" cy="18" r="10" />
        <ellipse cx="32" cy="37" rx="25" ry="20" />
      </g>
      <g fill="#fff">
        <circle cx="18" cy="18" r="6" />
        <circle cx="46" cy="18" r="6" />
      </g>
      {eyes(18, 14)}
      <path
        d="M17 40q15 13 30 0"
        fill="none"
        stroke={dark}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </>
  ),
  donkey: (
    <>
      <g fill="#8d93a8">
        <ellipse cx="18" cy="15" rx="6" ry="14" transform="rotate(-18 18 15)" />
        <ellipse cx="46" cy="15" rx="6" ry="14" transform="rotate(18 46 15)" />
        <ellipse cx="32" cy="36" rx="17" ry="23" />
      </g>
      <g fill="#e9c6c0">
        <ellipse cx="18" cy="16" rx="2.5" ry="9" transform="rotate(-18 18 16)" />
        <ellipse cx="46" cy="16" rx="2.5" ry="9" transform="rotate(18 46 16)" />
      </g>
      <path d="M26 12q6-7 12 0l-3 12h-6Z" fill="#4a4d63" />
      <ellipse cx="32" cy="49" rx="13" ry="10" fill="#e8e9f0" />
      <g fill={dark}>
        <circle cx="27" cy="46" r="1.8" />
        <circle cx="37" cy="46" r="1.8" />
      </g>
      {eyes(31, 8)}
      {smile(51)}
    </>
  ),
  dove: (
    <>
      <path
        d="M4 29q10-2 16 4 2-14 14-24 6 10 2 20 4-5 11-5 8 0 9 8l5 3-5 2q-2 17-20 17-16 0-22-12Q8 39 4 29Z"
        fill="#fff"
      />
      <path d="M56 32l6 3-6 3Z" fill="#f0a030" />
      <path d="M22 35q8 8 18 2" fill="none" stroke="#b9c6e6" strokeWidth="2.5" />
      <circle cx="49" cy="31" r="2.5" fill={dark} />
      <path d="M48 53q6 2 10-3" fill="none" stroke="#4da447" strokeWidth="2.5" />
      <path d="M52 52q4-7 9-5-2 6-9 5ZM50 53q3 7 9 6-1-6-9-6Z" fill="#4da447" />
    </>
  ),
  fish: (
    <>
      <path d="M46 32L60 18q-3 14 0 28Z" fill="#e0862a" />
      <path d="M22 17q10-10 18-3l-2 8Z" fill="#e0862a" />
      <ellipse cx="28" cy="33" rx="23" ry="17" fill="#f7a83b" />
      <path
        d="M24 19q8 14 0 28M36 20q7 13 0 26"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="15" cy="29" r="4.5" fill="#fff" />
      <circle cx="14" cy="29" r="2.5" fill={dark} />
      <path d="M8 38q4 3 8 1" fill="none" stroke={dark} strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
};

export const TravellerIcon = ({ name }: { name: Traveller }) => (
  <svg className="traveller" viewBox="0 0 64 64" aria-hidden="true">
    {drawings[name]}
  </svg>
);
