const LETTERS: Record<string, string> = {
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  ł: "l",
  đ: "d",
  ı: "i",
  ɔ: "o",
  ɛ: "e",
  ŋ: "n",
  ɖ: "d",
  ƒ: "f",
  ɣ: "g",
  ʋ: "v",
  ɓ: "b",
  ɗ: "d",
  ƙ: "k",
  ƴ: "y",
};

/** Text as people type it in a search: no accents, capitals or apostrophes. */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ßæœøłđıɔɛŋɖƒɣʋɓɗƙƴ]/g, (letter) => LETTERS[letter]!)
    .normalize("NFKD")
    .replace(/[\p{M}'’‘ʻʼ]/gu, "");
}

const SHORT_WORDS: Record<string, string> = {
  "o'er": "over",
  "e'er": "ever",
  "ne'er": "never",
  "tho'": "though",
  "thro'": "through",
  "tho't": "thought",
  "tho'ts": "thoughts",
  "bro't": "brought",
  "'tis": "it is",
  "'twas": "it was",
};

/** Old hymnals shorten words to fit the tune. Gives the words people know: heav'n is heaven. */
export function spellOut(text: string): string {
  return text.replace(/[’‘]/g, "'").replace(/(?<!\p{L})'?\p{L}+(?:'\p{L}*)?/gu, (word) => {
    const full = SHORT_WORDS[word.toLowerCase()];
    if (full) return /^'?\p{Lu}/u.test(word) ? full[0]!.toUpperCase() + full.slice(1) : full;
    return word.replace(/(?<=\p{L}{2})'(?=(?:n|r|d|ry|st|ring|ning)(?:s|s?t)?$)/iu, "e");
  });
}

/**
 * How many typing mistakes lie between `typed` and the start of `word`: a letter that is wrong,
 * missing, extra, or swapped with its neighbour.
 */
export function distanceToPrefix(typed: string, word: string): number {
  let beforeLast: number[] = [];
  let last = Array.from({ length: word.length + 1 }, (_, column) => column);
  for (let row = 1; row <= typed.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= word.length; column += 1) {
      const same = typed[row - 1] === word[column - 1];
      let best = Math.min(
        last[column]! + 1,
        current[column - 1]! + 1,
        last[column - 1]! + (same ? 0 : 1),
      );
      const swapped =
        row > 1 &&
        column > 1 &&
        typed[row - 1] === word[column - 2] &&
        typed[row - 2] === word[column - 1];
      if (swapped) best = Math.min(best, beforeLast[column - 2]! + 1);
      current.push(best);
    }
    beforeLast = last;
    last = current;
  }
  return Math.min(...last);
}
