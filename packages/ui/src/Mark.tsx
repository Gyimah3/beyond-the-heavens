// Kept as files, because the content security policy refuses images written into the page.
import mark from "./brand/mark.svg?no-inline";
import markSmall from "./brand/mark-small.svg?no-inline";

/** The dove. The small drawing has fewer, wider cuts, so it stays clear below about 40 pixels. */
export function Mark({ small = false }: { small?: boolean }) {
  return <img src={small ? markSmall : mark} alt="" draggable={false} />;
}
