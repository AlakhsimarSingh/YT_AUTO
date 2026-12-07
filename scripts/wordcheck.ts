// Compares what a take says (from speech recognition) with the script line.
// Normalizes the things that legitimately differ: case, punctuation,
// apostrophes, and numbers written as digits ("74" vs "seventy-four").

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

const numberWords = (n: number): string => {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : "");
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${numberWords(n % 100)}` : ""}`;
  // Years are said in pairs: 1994 "nineteen ninety-four", 1907 "nineteen oh seven", 2026 "twenty twenty-six".
  if ((n >= 1100 && n < 2000) || (n >= 2010 && n < 2100)) {
    const lo = n % 100;
    return `${numberWords(Math.floor(n / 100))} ${lo === 0 ? "hundred" : lo < 10 ? `oh ${ONES[lo]}` : numberWords(lo)}`;
  }
  if (n < 1_000_000) return `${numberWords(Math.floor(n / 1000))} thousand${n % 1000 ? ` ${numberWords(n % 1000)}` : ""}`;
  return String(n);
};

export const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/\d+/g, (d) => ` ${numberWords(Number(d))} `)
    .replace(/[’']/g, "")
    .replace(/[^a-z]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

// Word-level edit distance. Two words heard as one, or one as two, are the
// same speech spelled differently ("any more" / "anymore"), not an error.
export const wordErrors = (expected: string, heard: string) => {
  const a = words(expected);
  const b = words(heard);
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && a[i - 2] + a[i - 1] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 1]);
      if (j > 1 && a[i - 1] === b[j - 2] + b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 1][j - 2]);
    }
  }
  return d[a.length][b.length];
};
