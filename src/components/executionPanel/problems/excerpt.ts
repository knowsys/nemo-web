import type { DiagnosticLabel } from "../../../nemoWorker/diagnostics";

/**
 * The line of a text at which a label's span starts, cut into what comes before the span, the
 * part of the span on that line (the mark), and what follows
 */
export interface Excerpt {
  before: string;
  mark: string;
  after: string;
  /** Whether text before or after the excerpt was left out, as the line is long */
  isCutAtStart: boolean;
  isCutAtEnd: boolean;
  /** The column of the mark in UTF-16 code units, from 1, as the editor counts it */
  editorColumn: number;
}

/** How many characters of a long line an excerpt keeps before its mark, and in all */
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
 * Returns how many UTF-16 code units, which the strings of JavaScript count, come before a
 * column of a line, which counts code points from 1
 */
function unitsBefore(lineText: string, column: number) {
  return Array.from(lineText)
    .slice(0, Math.max(0, column - 1))
    .join("").length;
}

/**
 * Returns the excerpt of the line at which a label's span starts in a text, or `undefined` if the
 * text has no such line
 *
 * A span that goes on in the next lines is marked to the end of the line. A span without an end,
 * or one that ends where it starts, marks the token at its start.
 */
export function excerptOf(
  text: string,
  {
    line,
    column,
    endLine,
    endColumn,
  }: Pick<DiagnosticLabel, "line" | "column" | "endLine" | "endColumn">,
): Excerpt | undefined {
  const lineText = linesOf(text)[line - 1];
  if (lineText === undefined) {
    return undefined;
  }
  const start = unitsBefore(lineText, column);

  let end = start;
  if (endLine === line && endColumn !== undefined) {
    end = unitsBefore(lineText, endColumn);
  } else if (endLine !== undefined && endLine > line) {
    end = lineText.trimEnd().length;
  }
  if (end <= start && start < lineText.length) {
    TOKEN.lastIndex = start;
    end = start + (TOKEN.exec(lineText)?.[0] ?? lineText[start]).length;
  }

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
  return {
    before: lineText.slice(from, start),
    // Past the end of the line, the mark is a space after it
    mark: start < lineText.length ? lineText.slice(start, markEnd) : " ",
    after: lineText.slice(markEnd, to),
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
