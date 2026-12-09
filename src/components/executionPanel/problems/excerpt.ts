import type { SourceRange } from "../../../nemoWorker/nemoWASM";

/**
 * The line at which a range starts, cut into what comes before the range, the part of the range
 * on that line (the mark), and what follows
 */
export interface Excerpt {
  before: string;
  mark: string;
  after: string;
  /** Whether text before or after the excerpt was left out, as the line is long */
  isCutAtStart: boolean;
  isCutAtEnd: boolean;
}

/** How many characters of a long line an excerpt keeps before its mark, and in all */
const KEPT_BEFORE = 40;
const KEPT_IN_ALL = 120;

/**
 * Returns the excerpt of the line at which a range starts
 *
 * A range that goes on in the next lines is marked to the end of the line.
 */
export function excerptOf({
  line,
  column,
  endLine,
  endColumn,
  lineText,
}: SourceRange): Excerpt {
  const start = column - 1;
  const end = endLine === line ? endColumn - 1 : lineText.length;

  let from = 0;
  let to = lineText.length;
  if (lineText.length > KEPT_IN_ALL) {
    from = Math.max(0, start - KEPT_BEFORE);
    to = Math.min(lineText.length, from + KEPT_IN_ALL);
    // Without cutting a character in two
    if (/[\uDC00-\uDFFF]/.test(lineText[from] ?? "")) {
      from -= 1;
    }
    if (/[\uDC00-\uDFFF]/.test(lineText[to] ?? "")) {
      to += 1;
    }
  }
  const markEnd = Math.min(end, to);
  const mark = lineText.slice(start, markEnd);
  return {
    before: lineText.slice(from, start),
    // An empty range, such as at the end of the input, is marked as a space
    mark: mark === "" ? " " : mark,
    after: lineText.slice(markEnd, to),
    isCutAtStart: from > 0,
    isCutAtEnd: to < lineText.length,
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
