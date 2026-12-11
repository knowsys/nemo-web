import { ListedExample } from "./files/listOfExamples";

/**
 * How an example matches a search
 */
export interface ExampleMatch {
  /** A line of the program that has a searched word, if the description of the example lacks one */
  line?: string;
}

/**
 * Returns the words of a search, in lower case
 */
export function searchWords(query: string): string[] {
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== "");
}

/**
 * Returns how an example matches a search, or `undefined` if it does not match
 *
 * Every word must occur, whatever its case, in the number, name or summary of the example, in
 * the name of its group, or in the text of its program. Without the text of the program, only
 * the description is searched.
 */
export function matchExample(
  listed: ListedExample,
  words: string[],
  programText: string | undefined,
): ExampleMatch | undefined {
  const { example, group, number } = listed;
  const description = [number, example.name, example.summary, group.group.name]
    .join("\n")
    .toLowerCase();
  const lines = programText?.split("\n") ?? [];

  let line: string | undefined;
  for (const word of words) {
    if (description.includes(word)) {
      continue;
    }
    const found = lines.filter((text) => text.toLowerCase().includes(word));
    if (found.length === 0) {
      return undefined;
    }
    // A rule that uses the word says more than a comment that mentions it
    line ??= (
      found.find((text) => !text.trimStart().startsWith("%")) ?? found[0]
    ).trim();
  }
  return { line };
}
