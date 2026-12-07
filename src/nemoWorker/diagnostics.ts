/**
 * Where a diagnostic of the engine points: a span of the program or of a module
 */
export interface DiagnosticLabel {
  /** What is at the span, such as `here` */
  message: string;
  /** {@link PROGRAM_SOURCE} for the program, or else the resource of a module, such as `lib.rls` */
  source: string;
  /** Where the span starts, from 1 */
  line: number;
  /** Where the span starts, from 1, in characters (Unicode code points) */
  column: number;
  /** Where the span ends, as `line`, if the engine says so */
  endLine?: number;
  /** Just after the span, as `column`, if the engine says so */
  endColumn?: number;
}

/**
 * An error or a warning of the engine, as it reports them
 *
 * Messages, notes and hints write code between backticks, such as `?x`.
 */
export interface Diagnostic {
  /** Such as `N0204` */
  code?: string;
  severity: "error" | "warning";
  message: string;
  labels: DiagnosticLabel[];
  notes: string[];
  hints: string[];
}

/**
 * The source of the labels that point into the program
 */
export const PROGRAM_SOURCE = "<program>";

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((entry) => typeof entry === "string")
  );
}

function isLabel(value: unknown): value is DiagnosticLabel {
  const label = value as DiagnosticLabel;
  return (
    typeof value === "object" &&
    value !== null &&
    typeof label.message === "string" &&
    typeof label.source === "string" &&
    Number.isInteger(label.line) &&
    Number.isInteger(label.column) &&
    (label.endLine === undefined || Number.isInteger(label.endLine)) &&
    (label.endColumn === undefined || Number.isInteger(label.endColumn))
  );
}

/**
 * Returns a diagnostic as the page expects it, or `undefined` for something else
 */
function asDiagnostic(value: unknown): Diagnostic | undefined {
  if (typeof value !== "object" || value === null) {
    return undefined;
  }
  const { code, severity, message, labels, notes, hints } = value as Record<
    string,
    unknown
  >;
  if (typeof message !== "string") {
    return undefined;
  }
  return {
    code: typeof code === "string" && code !== "" ? code : undefined,
    severity: severity === "error" ? "error" : "warning",
    message,
    labels: Array.isArray(labels) ? labels.filter(isLabel) : [],
    notes: isStringArray(notes) ? notes : [],
    hints: isStringArray(hints) ? hints : [],
  };
}

/**
 * Returns the diagnostics of plain diagnostic objects, such as those of `NemoEngine.reports()`
 */
export function asDiagnostics(values: unknown): Diagnostic[] {
  return Array.isArray(values)
    ? values.flatMap((value) => asDiagnostic(value) ?? [])
    : [];
}

/**
 * Returns the message of something thrown, without the `Error: ` of plain errors
 */
export function messageOf(error: unknown) {
  if (error instanceof Error) {
    return error.name === "Error" ? error.message : String(error);
  }
  return String(error);
}

/**
 * Returns the diagnostics of an error of the engine, which carries them in `diagnostics`, or
 * else one diagnostic with the message of the error, such as for a crash
 */
export function diagnosticsOf(error: unknown): Diagnostic[] {
  const diagnostics = asDiagnostics(
    (error as { diagnostics?: unknown } | null | undefined)?.diagnostics,
  );
  if (diagnostics.length > 0) {
    return diagnostics;
  }
  return [
    {
      severity: "error",
      message: messageOf(error),
      labels: [],
      notes: [],
      hints: [],
    },
  ];
}

/**
 * An error as a web worker passes it on: errors lose their `diagnostics` when they are posted
 */
export interface PostedError {
  name: string;
  message: string;
  diagnostics?: unknown;
}

export function toPostedError(error: unknown): PostedError {
  return {
    name: error instanceof Error ? error.name : "Error",
    message: error instanceof Error ? error.message : String(error),
    diagnostics: (error as { diagnostics?: unknown } | null | undefined)
      ?.diagnostics,
  };
}

/**
 * Returns the error a web worker posted, with its diagnostics
 */
export function fromPostedError(value: unknown): unknown {
  if (
    typeof value !== "object" ||
    value === null ||
    typeof (value as PostedError).message !== "string"
  ) {
    return value;
  }
  const { name, message, diagnostics } = value as PostedError;
  const error = new Error(message) as Error & { diagnostics?: unknown };
  error.name = typeof name === "string" ? name : "Error";
  if (diagnostics !== undefined) {
    error.diagnostics = diagnostics;
  }
  return error;
}
