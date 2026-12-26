/** Simple drawings of our own, one for each thing to do with children. */
const drawings = {
  stories: (
    <>
      <path d="M24 13c-4-4-10-5-17-4v27c7-1 13 0 17 4 4-4 10-5 17-4V9c-7-1-13 0-17 4Z" />
      <path d="M24 13v27" />
    </>
  ),
  teams: (
    <>
      <path d="M14 8h20v11a10 10 0 0 1-20 0V8Z" />
      <path d="M14 12H7c0 7 3 10 8 11M34 12h7c0 7-3 10-8 11M24 29v7M15 41h18M19 41c0-3 2-5 5-5s5 2 5 5" />
    </>
  ),
  alone: (
    <>
      <circle cx="24" cy="15" r="7" />
      <path d="M10 41c0-9 6-14 14-14s14 5 14 14M20 36l3 3 6-6" />
    </>
  ),
  games: (
    <>
      <circle cx="17" cy="28" r="11" />
      <circle cx="35" cy="17" r="7" />
      <circle cx="35" cy="36" r="4" />
      <path d="M11 26c0-3 2-5 5-5M31 16c0-2 1-3 3-3" />
    </>
  ),
  songs: (
    <>
      <path d="M18 35V11l20-4v24" />
      <circle cx="13" cy="35" r="5" />
      <circle cx="33" cy="31" r="5" />
    </>
  ),
  build: (
    <>
      <rect x="5" y="8" width="38" height="28" rx="3" />
      <path d="M11 30c3-8 9-8 12 0M22 30c4-11 11-11 15 0" />
      <circle cx="33" cy="15" r="3" />
      <path d="M17 42h14" />
    </>
  ),
  pairs: (
    <>
      <rect x="6" y="11" width="21" height="28" rx="3" transform="rotate(-8 16 25)" />
      <path d="m30 10 9 2a3 3 0 0 1 2 4l-5 22a3 3 0 0 1-4 2l-3-1" />
      <path d="M16 20v9M12 24h9" />
    </>
  ),
  order: (
    <>
      <path d="M21 11h21M21 24h21M21 37h21" />
      <path d="m8 9 3-2v8M8 21c1-2 6-2 6 1 0 2-3 3-6 6h6M8 34h6l-3 3c3 0 4 5-3 4" />
    </>
  ),
  verse: (
    <>
      <rect x="5" y="9" width="16" height="12" rx="3" />
      <rect x="25" y="9" width="18" height="12" rx="3" />
      <rect x="5" y="27" width="22" height="12" rx="3" />
      <rect x="31" y="27" width="12" height="12" rx="3" />
    </>
  ),
} as const;

export type Activity = keyof typeof drawings;

export function ActivityIcon({ name }: { name: Activity }) {
  return (
    <svg
      className="activity-icon"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {drawings[name]}
    </svg>
  );
}
