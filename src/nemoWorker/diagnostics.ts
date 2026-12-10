import type { Diagnostic, NemoError } from "./nemoWASM";

/**
 * Returns an error that was thrown, which carries its diagnostics if the engine threw it, or
 * `undefined` for something else that was thrown
 */
function nemoErrorOf(error: unknown): NemoError | undefined {
  return error instanceof Error ? error : undefined;
}

/**
 * Returns whether the engine threw an error, after which it can be used further, as opposed
 * to a crash, such as a panic, after which it cannot
 */
export function isEngineError(error: unknown) {
  return (nemoErrorOf(error)?.diagnostics ?? []).length > 0;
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
  const diagnostics = nemoErrorOf(error)?.diagnostics ?? [];
  if (diagnostics.length > 0) {
    return diagnostics;
  }
  const message = messageOf(error);
  return [
    {
      code: "",
      severity: "error",
      message,
      fields: {},
      labels: [],
      notes: [],
      hints: [],
      rendered: message,
    },
  ];
}

/**
 * An error as a web worker passes it on: errors lose their `diagnostics` when they are posted
 */
export interface PostedError {
  name: string;
  message: string;
  diagnostics?: Diagnostic[];
}

export function toPostedError(error: unknown): PostedError {
  const nemoError = nemoErrorOf(error);
  return {
    name: nemoError?.name ?? "Error",
    message: nemoError?.message ?? String(error),
    diagnostics: nemoError?.diagnostics,
  };
}

/**
 * Returns the error a web worker posted, with its diagnostics
 */
export function fromPostedError({
  name,
  message,
  diagnostics,
}: PostedError): NemoError {
  const error: NemoError = new Error(message);
  error.name = name;
  if (diagnostics !== undefined) {
    error.diagnostics = diagnostics;
  }
  return error;
}
