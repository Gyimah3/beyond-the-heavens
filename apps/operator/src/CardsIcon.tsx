/** Cards in rows. The fewer rows, the larger the cards. */
export function CardsIcon({ rows }: { rows: number }) {
  const step = 18 / rows;
  const places = Array.from({ length: rows }, (_, place) => 3 + place * step);
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
      {places.flatMap((y) =>
        places.map((x) => (
          <rect key={`${x} ${y}`} x={x} y={y} width={step - 2} height={step - 2} rx="1" />
        )),
      )}
    </svg>
  );
}
