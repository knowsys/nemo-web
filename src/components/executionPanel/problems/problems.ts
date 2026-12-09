import type { Diagnostic } from "../../../nemoWorker/nemoWASM";

/**
 * A diagnostic of a run, as the output panel shows it
 */
export interface Problem extends Diagnostic {
  /** The resource of a local file that the program reads but that is not among the input files */
  missingFile?: string;
}

/**
 * The code of the error about a resource that was not provided, which names it in the field
 * `resource`
 */
const RESOURCE_NOT_PROVIDED = "N5513";

/**
 * Returns the problems of the diagnostics of a run, the errors first
 */
export function problemsOf(diagnostics: Diagnostic[]): Problem[] {
  return [
    ...diagnostics.filter(({ severity }) => severity === "error"),
    ...diagnostics.filter(({ severity }) => severity !== "error"),
  ].map((diagnostic) =>
    diagnostic.code === RESOURCE_NOT_PROVIDED
      ? { ...diagnostic, missingFile: diagnostic.fields.resource }
      : diagnostic,
  );
}
