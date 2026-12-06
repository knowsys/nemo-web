import { Diagnostic, PROGRAM_SOURCE } from "../../../nemoWorker/diagnostics";
import type { InputFile } from "../../../InputFilesContext/InputFilesContext";
import { readText } from "../../../readText";

/**
 * A diagnostic of a run, as the output panel shows it
 */
export interface Problem extends Diagnostic {
  /** The resource of a local file that the program reads but that is not among the input files */
  missingFile?: string;
}

/**
 * What the engine says of a local file it does not have: in the browser, it has no other files
 * than the input files
 */
const MISSING_FILE =
  /^could not read `([^`]+)`: operation not supported on this platform$/;

/**
 * Returns the problems of the diagnostics of a run: each once, the errors first
 */
export function problemsOf(diagnostics: Diagnostic[]): Problem[] {
  const keys = new Set<string>();
  const unique = diagnostics.filter((diagnostic) => {
    const key = JSON.stringify([
      diagnostic.code,
      diagnostic.severity,
      diagnostic.message,
      diagnostic.labels,
    ]);
    if (keys.has(key)) {
      return false;
    }
    keys.add(key);
    return true;
  });
  return [
    ...unique.filter(({ severity }) => severity === "error"),
    ...unique.filter(({ severity }) => severity !== "error"),
  ].map((diagnostic) => {
    const missingFile =
      diagnostic.labels.length === 0
        ? MISSING_FILE.exec(diagnostic.message)?.[1]
        : undefined;
    return missingFile === undefined || missingFile.includes("://")
      ? diagnostic
      : { ...diagnostic, missingFile };
  });
}

/**
 * Returns the texts that the labels of problems point into, by their sources: the program and
 * the modules among the input files, as the run read them
 */
export async function sourceTextsOf(
  problems: Problem[],
  programText: string,
  inputs: InputFile[],
): Promise<Map<string, string>> {
  const texts = new Map([[PROGRAM_SOURCE, programText]]);
  const sources = new Set(
    problems.flatMap(({ labels }) => labels.map(({ source }) => source)),
  );
  for (const source of sources) {
    const input = inputs.find(({ resource }) => resource === source);
    if (texts.has(source) || input === undefined) {
      continue;
    }
    const text =
      input.text ?? (await readText(input.file).catch(() => undefined));
    if (text !== undefined) {
      texts.set(source, text);
    }
  }
  return texts;
}
