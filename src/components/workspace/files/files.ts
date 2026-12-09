import type { InputFile } from "../../../InputFilesContext/InputFilesContext";

/**
 * The directory of the program in the editor, in which its module input files lie
 */
export const PROGRAM_DIRECTORY = "file:///";

/**
 * The name under which the language server sees the program in the editor
 */
export const PROGRAM_RESOURCE = "program.rls";

export const PROGRAM_URI = PROGRAM_DIRECTORY + PROGRAM_RESOURCE;

/**
 * The ID of the program among the files of the workspace, beside the IDs of the input files
 */
export const PROGRAM_ID = "program";

/**
 * Returns the URI of an input file, in the directory of the program
 */
export function uriOf(resource: string) {
  return (
    PROGRAM_DIRECTORY + resource.split("/").map(encodeURIComponent).join("/")
  );
}

/**
 * Why an input file cannot have a name
 */
export type NameProblem = "empty" | "reserved" | "taken";

/**
 * Returns why an input file cannot have a name, or `undefined` if it can:
 * the input file with `id`, or a new one without it
 */
export function problemWithName(
  name: string,
  inputs: InputFile[],
  id?: string,
): NameProblem | undefined {
  if (name === "") {
    return "empty";
  }
  const uri = uriOf(name);
  if (uri === PROGRAM_URI) {
    return "reserved";
  }
  if (
    inputs.some((input) => input.id !== id && uriOf(input.resource) === uri)
  ) {
    return "taken";
  }
  return undefined;
}

export function formatFileSize(size: number) {
  let index = size == 0 ? 0 : Math.floor(Math.log(size) / Math.log(1000));
  if (index > 4) {
    index = 4;
  }
  return (
    (size / Math.pow(1000, index)).toFixed(index === 0 ? 0 : 1) +
    " " +
    ["B", "KB", "MB", "GB", "TB"][index]
  );
}
