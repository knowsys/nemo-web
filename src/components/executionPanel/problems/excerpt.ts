/**
 * The line of a text that a diagnostic points to, cut into what comes before the token at its
 * column, the token, and what follows
 */
export interface Excerpt {
  before: string;
  token: string;
  after: string;
  /** Whether text before or after the excerpt was left out, as the line is long */
  isCutAtStart: boolean;
  isCutAtEnd: boolean;
  /** The column of the token in UTF-16 code units, from 1, as the editor counts it */
  editorColumn: number;
}

/** How many characters of a long line an excerpt keeps before its token, and in all */
const KEPT_BEFORE = 40;
const KEPT_IN_ALL = 120;

/**
 * Tokens of Nemo, roughly: strings, IRIs, names (also variables, directives, numbers and names of
 * modules, such as `lib::p`), and the arrow of rules; else one character
 */
const TOKEN =
  /"(?:[^"\\\n]|\\.)*"?|<[^>\s]*>?|[?!$@]?[\p{L}\p{N}_](?:[\p{L}\p{N}_-]|::)*|:-|\S/uy;

/**
 * Returns the lines of a text, as the engine counts them
 */
function linesOf(text: string) {
  return text.split(/\r\n|\r|\n/);
}

/**
 * Returns the excerpt of a line and column of a text (both from 1, the column in code points),
 * or `undefined` if the text has no such line
 */
export function excerptOf(
  text: string,
  line: number,
  column: number,
): Excerpt | undefined {
  const lineText = linesOf(text)[line - 1];
  if (lineText === undefined) {
    return undefined;
  }
  // From code points to UTF-16 code units, which the strings of JavaScript count
  const codePoints = Array.from(lineText);
  const start = codePoints.slice(0, Math.max(0, column - 1)).join("").length;

  // Past the end of the line, the mark is a space after it
  let token = " ";
  if (start < lineText.length) {
    TOKEN.lastIndex = start;
    token = TOKEN.exec(lineText)?.[0] ?? lineText[start];
  }
  const end = Math.min(start + token.length, lineText.length);

  let from = 0;
  let to = lineText.length;
  if (lineText.length > KEPT_IN_ALL) {
    from = Math.max(0, start - KEPT_BEFORE);
    to = Math.min(lineText.length, Math.max(end, from + KEPT_IN_ALL));
    // Without cutting a character in two
    if (/[\uDC00-\uDFFF]/.test(lineText[from] ?? "")) {
      from -= 1;
    }
    if (/[\uDC00-\uDFFF]/.test(lineText[to] ?? "")) {
      to += 1;
    }
  }
  return {
    before: lineText.slice(from, start),
    token,
    after: lineText.slice(end, to),
    isCutAtStart: from > 0,
    isCutAtEnd: to < lineText.length,
    editorColumn: start + 1,
  };
}

/**
 * Returns the parts of a message: text, and code that it writes between backticks
 */
export function partsOfMessage(
  message: string,
): { text: string; isCode: boolean }[] {
  const pieces = message.split("`");
  // A backtick without its partner is text
  if (pieces.length % 2 === 0) {
    const last = pieces.pop()!;
    pieces[pieces.length - 1] += "`" + last;
  }
  return pieces
    .map((text, index) => ({ text, isCode: index % 2 === 1 }))
    .filter(({ text, isCode }) => isCode || text !== "");
}
