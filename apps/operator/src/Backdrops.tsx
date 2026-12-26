import type { ReactNode } from "react";
import type { Backdrop } from "@bth/core";

const sky = (id: string, top: string, bottom: string) => (
  <>
    <defs>
      <linearGradient id={id} x2="0" y2="1">
        <stop offset="0" stopColor={top} />
        <stop offset="1" stopColor={bottom} />
      </linearGradient>
    </defs>
    <rect width="1600" height="900" fill={`url(#${id})`} />
  </>
);

const smallStars = (
  <g fill="#fff" opacity="0.7">
    {Array.from({ length: 34 }, (_, star) => (
      <circle key={star} cx={(star * 397) % 1600} cy={(star * 149) % 470} r={2 + (star % 3)} />
    ))}
  </g>
);

const landAndSea = (
  <>
    <path d="M0 600q180-120 420-70t520-30 660 20v380H0Z" fill="#8cc063" />
    <path d="M980 900q-80-120 120-150t160-120q180-30 340-10v280Z" fill="#2f7fd6" />
    <path
      d="M1200 720q40-16 80 0t80 0M1340 790q40-16 80 0t80 0M1130 830q40-16 80 0t80 0M1420 680q40-16 80 0"
      fill="none"
      stroke="#bfe0ff"
      strokeWidth="7"
      strokeLinecap="round"
    />
    <path d="M0 720q260-70 560-30t480 210H0Z" fill="#6fae4d" />
  </>
);

const clouds = (
  <g fill="#fff" opacity="0.85">
    <path d="M300 210q-44 0-40-36 10-30 46-24 22-36 62-22 30 10 32 36 44 0 40 46Z" />
    <path d="M1090 160q-44 0-40-36 10-30 46-24 22-36 62-22 30 10 32 36 44 0 40 46Z" />
  </g>
);

/** Drawn for this app, 1600 by 900. */
const drawings: Record<Backdrop, ReactNode> = {
  field: (
    <>
      {sky("field-sky", "#6fb4ee", "#e8f5ff")}
      {clouds}
      <path d="M0 560q220-130 460-50t480-20 660 30v380H0Z" fill="#cfae68" />
      <path d="M0 690q380-90 780-40t820-20v270H0Z" fill="#b8934c" />
    </>
  ),
  flood: (
    <>
      {sky("flood-sky", "#26304f", "#6f82a8")}
      <path
        d="M0 640q100-46 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0v260H0Z"
        fill="#2a5f9e"
      />
    </>
  ),
  after: (
    <>
      {sky("after-sky", "#58a9ec", "#fff1cf")}
      <path d="M0 640q260-190 560-110t440 30 600-60v400H0Z" fill="#8cc063" />
      <path d="M0 740q360-80 800-30t800-30v220H0Z" fill="#6fae4d" />
    </>
  ),
  land: (
    <>
      {sky("land-sky", "#58a9ec", "#dff1ff")}
      {landAndSea}
    </>
  ),
  sky: (
    <>
      {/* Day on one side and night on the other, for the sun, the moon and the stars. */}
      <defs>
        <linearGradient id="day-night">
          <stop offset="0" stopColor="#7cc0f5" />
          <stop offset="0.42" stopColor="#7c8fd8" />
          <stop offset="0.62" stopColor="#2b3a80" />
          <stop offset="1" stopColor="#101a4a" />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill="url(#day-night)" />
      {landAndSea}
    </>
  ),
  road: (
    <>
      {sky("road-sky", "#f2935c", "#ffe3b0")}
      <path d="M0 560q240-120 520-50t480-60 600 40v410H0Z" fill="#b98a55" />
      <g fill="#f3dcb0" stroke="#7a5a35" strokeWidth="5">
        <path d="M1130 480v-70h80v70ZM1210 480v-110h90v110ZM1300 480v-80h80v80ZM1380 490v-60h70v60Z" />
      </g>
      <g fill="#6b4a2a">
        <path d="M1160 480v-34h22v34ZM1242 480v-40h26v40ZM1328 480v-34h22v34Z" />
      </g>
      <path d="M0 680q400-100 900-50t700-40v310H0Z" fill="#a27343" />
      <path d="M160 900q240-150 560-190t540-230h60q-160 200-420 270T640 900Z" fill="#e6c48d" />
    </>
  ),
  night: (
    <>
      {sky("night-sky", "#0c1540", "#33478f")}
      {smallStars}
      <path d="M0 650q240-130 520-60t480-40 600 40v310H0Z" fill="#2c4a52" />
      <path d="M0 760q400-80 820-40t780-20v200H0Z" fill="#243d44" />
    </>
  ),
  house: (
    <>
      <rect width="1600" height="900" fill="#e2bd86" />
      <path
        d="M0 120h1600M0 260h360M620 260h980M0 400h360M620 400h980M0 540h1600"
        stroke="#c99f66"
        strokeWidth="6"
      />
      <path d="M360 470V210q130-120 260 0v260Z" fill="#101a4a" stroke="#8a5521" strokeWidth="18" />
      <g fill="#fff">
        <circle cx="420" cy="380" r="4" />
        <circle cx="560" cy="300" r="4" />
        <circle cx="520" cy="420" r="3" />
      </g>
      <path d="M0 680h1600v220H0Z" fill="#a8743f" />
      <path d="M180 900q40-130 620-130t620 130Z" fill="#a83232" />
      <path d="M270 900q50-90 530-90t530 90" fill="none" stroke="#f4bd3f" strokeWidth="12" />
    </>
  ),
};

/** Water that lies in front of what floats in it. */
const inFront: Partial<Record<Backdrop, ReactNode>> = {
  flood: (
    <path
      d="M0 720q100 40 200 0t200 0 200 0 200 0 200 0 200 0 200 0 200 0v180H0Z"
      fill="#3b78bd"
      opacity="0.88"
    />
  ),
};

export const BackdropPicture = ({ name }: { name: Backdrop }) => (
  <svg viewBox="0 0 1600 900" aria-hidden="true">
    {drawings[name]}
  </svg>
);

export const FrontPicture = ({ name }: { name: Backdrop }) =>
  inFront[name] ? (
    <svg className="scene-front" viewBox="0 0 1600 900" aria-hidden="true">
      {inFront[name]}
    </svg>
  ) : null;
