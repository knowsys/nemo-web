import "./FileNameInput.css";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useInputFiles } from "../../InputFilesContext/InputFilesContext";
import { problemWithName } from "../workspace/files";

export interface FileNameInputProps {
  /** The ID of the file to rename, or `undefined` to name a new file */
  id?: string;
  initialName: string;
  /**
   * Called once as the entry ends: with the name entered, or with `undefined` if it is cancelled,
   * left empty or unchanged, or the name cannot be used
   */
  onDone: (name: string | undefined) => void;
  className?: string;
}

/**
 * Where the user enters the name of a new file or a new name for one, with the name selected up to
 * its extension
 *
 * Enter and leaving the input accept the name, Escape cancels.
 */
export function FileNameInput({
  id,
  initialName,
  onDone,
  className,
}: FileNameInputProps) {
  const { t } = useTranslation("files");
  const { inputs } = useInputFiles();
  const problemId = useId();

  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(initialName);
  // The entry ends once, though the input may lose focus as it ends
  const isDoneRef = useRef(false);

  const enteredName = name.trim();
  // Nothing to do: a new file without a name, or a file under its own name
  const isUnchanged =
    id === undefined ? enteredName === "" : enteredName === initialName;
  const problem = isUnchanged
    ? undefined
    : problemWithName(enteredName, inputs, id);
  const problemText =
    problem === "empty"
      ? t("nameEmpty")
      : problem === "reserved"
        ? t("nameReserved")
        : problem === "taken"
          ? t("nameTaken", {
              name: enteredName,
              interpolation: { escapeValue: false },
            })
          : undefined;

  const finish = (accept: boolean) => {
    if (isDoneRef.current) {
      return;
    }
    isDoneRef.current = true;
    onDone(
      accept && !isUnchanged && problem === undefined ? enteredName : undefined,
    );
  };

  useEffect(() => {
    const input = inputRef.current;
    if (input === null) {
      return;
    }
    input.focus();
    const extensionStart = input.value.lastIndexOf(".");
    input.setSelectionRange(
      0,
      extensionStart > 0 ? extensionStart : input.value.length,
    );
  }, []);

  return (
    <div className={"file-name-input" + (className ? " " + className : "")}>
      <input
        ref={inputRef}
        type="text"
        className={
          "form-control form-control-sm" +
          (problem !== undefined ? " is-invalid" : "")
        }
        value={name}
        placeholder={t("fileNamePlaceholder")}
        aria-label={t("fileName")}
        aria-invalid={problem !== undefined}
        aria-describedby={problem !== undefined ? problemId : undefined}
        onChange={(event) => setName(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (problem === undefined) {
              finish(true);
            }
          } else if (event.key === "Escape") {
            event.preventDefault();
            finish(false);
          }
        }}
        onBlur={() => finish(true)}
      />
      {problemText !== undefined && (
        <div id={problemId} className="file-name-problem">
          {problemText}
        </div>
      )}
    </div>
  );
}
