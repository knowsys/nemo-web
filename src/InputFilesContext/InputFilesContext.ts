import { createContext, Dispatch, SetStateAction, useContext } from "react";
import { nanoid } from "nanoid";
import { isModuleFile } from "../isModuleFile";

/**
 * A local file the program can read
 *
 * Imports read it by its `resource` name. A file whose name ends in `.rls` is a module instead,
 * which `@use` reads: `@use graph::closure` reads `graph/closure.rls`.
 */
export interface InputFile {
  /** Identifies the file while its name and contents change, as its tab in the editor does */
  id: string;
  resource: string;
  file: File;
  /**
   * The text of the file, once read: a module's when the file is added, so that the editor
   * checks the program against it, any other file's when the editor opens it
   */
  text?: string;
  /**
   * Whether the editor opens the file when it is added, as it does a module: so for the files of
   * an example, which are there to be read
   */
  isOpenedWhenAdded?: boolean;
}

/**
 * Returns the name of the file of a resource, without its directories
 */
function fileNameOf(resource: string) {
  return resource.split("/").pop()!;
}

/**
 * Returns the input file of a resource, with the text of a module read
 */
export async function inputFileOf(
  resource: string,
  file: File,
): Promise<InputFile> {
  const id = nanoid();
  if (!isModuleFile(resource)) {
    return { id, resource, file };
  }
  return { id, resource, file, text: await file.text() };
}

/**
 * Returns the input file of a resource with a text, such as a new file or one of an example
 */
export function textInputFile(resource: string, text: string): InputFile {
  return {
    id: nanoid(),
    resource,
    file: new File([text], fileNameOf(resource)),
    text,
  };
}

/**
 * Returns an input file with its text changed, as in the editor
 */
export function withText(input: InputFile, text: string): InputFile {
  return {
    ...input,
    file: new File([text], input.file.name, { type: input.file.type }),
    text,
  };
}

/**
 * Renames an input file, and reads its text if that makes it a module
 */
export function renameInputFile(
  setInputs: Dispatch<SetStateAction<InputFile[]>>,
  input: InputFile,
  resource: string,
) {
  setInputs((current) =>
    current.map((entry) =>
      entry.id === input.id ? { ...entry, resource } : entry,
    ),
  );
  if (isModuleFile(resource) && input.text === undefined) {
    input.file
      .text()
      .then((text) =>
        setInputs((current) =>
          current.map((entry) =>
            entry.id === input.id &&
            entry.file === input.file &&
            entry.text === undefined
              ? { ...entry, text }
              : entry,
          ),
        ),
      );
  }
}

/**
 * The input files of the program in the editor, shared by the editor, the execution panel and the examples
 */
export interface InputFiles {
  inputs: InputFile[];
  setInputs: Dispatch<SetStateAction<InputFile[]>>;
}

export const InputFilesContext = createContext<InputFiles | null>(null);

export function useInputFiles() {
  const inputFiles = useContext(InputFilesContext);
  if (inputFiles === null) {
    throw new Error("useInputFiles is used outside of an InputFilesProvider");
  }
  return inputFiles;
}
