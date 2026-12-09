import "./FilesSidebar.css";
import { DragEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  InputFile,
  inputFileOf,
  renameInputFile,
  textInputFile,
  useInputFiles,
} from "../../../InputFilesContext/InputFilesContext";
import { useAppSelector } from "../../../store";
import { selectProgramText } from "../../../store/programInfo/selectors/selectProgramText";
import { isModuleFile } from "../../../isModuleFile";
import { useFileTooltip } from "../../../useFileTooltip";
import { chooseFile } from "../../../chooseFile";
import { downloadBlob } from "../../../downloadBlob";
import { fileIconOf } from "../../editor/fileIconOf";
import { formatFileSize, PROGRAM_ID, PROGRAM_RESOURCE } from "./files";
import type { OpenFiles } from "../useOpenFiles";
import type { LeftOutFiles } from "../link/useWorkspaceLink";
import { FileNameInput } from "./FileNameInput";

export interface FilesSidebarProps {
  openFiles: OpenFiles;
  /** The files the link of the page leaves out */
  leftOut: LeftOutFiles;
}

/**
 * The name of a file as it is entered: of a new file, without `id`, or a new name
 */
interface NameEntry {
  id?: string;
  initialName: string;
}

function byName(a: InputFile, b: InputFile) {
  return a.resource.localeCompare(b.resource);
}

/**
 * The files of the workspace: the program, and the input files it reads
 */
export function FilesSidebar({ openFiles, leftOut }: FilesSidebarProps) {
  const { t } = useTranslation("files");
  const fileTooltip = useFileTooltip();
  const { inputs, setInputs } = useInputFiles();
  const programText = useAppSelector(selectProgramText);

  const [nameEntry, setNameEntry] = useState<NameEntry | undefined>();
  const [isDropTarget, setIsDropTarget] = useState(false);

  const modules = inputs
    .filter((input) => isModuleFile(input.resource))
    .sort(byName);
  const dataFiles = inputs
    .filter((input) => !isModuleFile(input.resource))
    .sort(byName);

  const addFiles = async (files: File[]) => {
    const added = await Promise.all(
      files.map((file) => inputFileOf(file.name, file)),
    );
    setInputs((current) => current.concat(added));
  };

  const remove = (input: InputFile) => {
    openFiles.close(input.id);
    setInputs((current) => current.filter((entry) => entry.id !== input.id));
  };

  const download = (input: InputFile | undefined) => {
    if (input === undefined) {
      downloadBlob(
        PROGRAM_RESOURCE,
        new Blob([programText], { type: "text/plain" }),
      );
    } else {
      downloadBlob(input.resource.split("/").pop()!, input.file);
    }
  };

  const finishNameEntry = (name: string | undefined) => {
    const entry = nameEntry;
    setNameEntry(undefined);
    if (entry === undefined || name === undefined) {
      return;
    }
    if (entry.id === undefined) {
      const input = textInputFile(name, "");
      setInputs((current) => [...current, input]);
      openFiles.open(input.id);
    } else {
      const input = inputs.find((input) => input.id === entry.id);
      if (input !== undefined) {
        renameInputFile(setInputs, input, name);
      }
    }
  };

  const nameInput = nameEntry !== undefined && (
    <FileNameInput
      key={nameEntry.id ?? ""}
      id={nameEntry.id}
      initialName={nameEntry.initialName}
      onDone={finishNameEntry}
      className="files-name-entry"
    />
  );

  const renderItem = (input: InputFile | undefined) => {
    const id = input?.id ?? PROGRAM_ID;
    if (nameEntry?.id !== undefined && nameEntry.id === id) {
      return (
        <li key={id} className="files-item">
          {nameInput}
        </li>
      );
    }
    const name = input?.resource ?? t("editor:program");
    const isActive = openFiles.activeId === id;
    return (
      <li key={id} className={"files-item" + (isActive ? " active" : "")}>
        <button
          type="button"
          className="files-item-open"
          aria-current={isActive ? "true" : undefined}
          title={input === undefined ? undefined : fileTooltip(input.resource)}
          onClick={() => openFiles.open(id)}
          onKeyDown={(event) => {
            if (event.key === "F2" && input !== undefined) {
              event.preventDefault();
              setNameEntry({ id: input.id, initialName: input.resource });
            }
          }}
        >
          <i
            className={
              "bi-" +
              (input === undefined
                ? "file-earmark-code"
                : fileIconOf(input.resource))
            }
            aria-hidden="true"
          />
          <span className="files-item-name">{name}</span>
          {leftOut.has(id) && (
            <i
              className="bi-exclamation-triangle-fill files-item-left-out"
              role="img"
              title={
                leftOut.get(id) === "binary"
                  ? t("notInLinkBinary")
                  : t("notInLinkLarge")
              }
              aria-label={
                leftOut.get(id) === "binary"
                  ? t("notInLinkBinary")
                  : t("notInLinkLarge")
              }
            />
          )}
          {input !== undefined && (
            <span className="files-item-size">
              {formatFileSize(input.file.size)}
            </span>
          )}
        </button>
        <div className="files-item-actions">
          {input !== undefined && (
            <button
              type="button"
              className="files-action"
              title={t("rename")}
              aria-label={t("renameNamed", {
                name,
                interpolation: { escapeValue: false },
              })}
              onClick={() =>
                setNameEntry({ id: input.id, initialName: input.resource })
              }
            >
              <i className="bi-pencil" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className="files-action"
            title={t("download")}
            aria-label={t("downloadNamed", {
              name,
              interpolation: { escapeValue: false },
            })}
            onClick={() => download(input)}
          >
            <i className="bi-download" aria-hidden="true" />
          </button>
          {input !== undefined && (
            <button
              type="button"
              className="files-action"
              title={t("remove")}
              aria-label={t("removeNamed", {
                name,
                interpolation: { escapeValue: false },
              })}
              onClick={() => remove(input)}
            >
              <i className="bi-trash" aria-hidden="true" />
            </button>
          )}
        </div>
      </li>
    );
  };

  // Files dropped from the computer are added, folders are left out
  const isFileDrag = (event: DragEvent<HTMLElement>) =>
    event.dataTransfer.types.includes("Files");
  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (!isFileDrag(event)) {
      return;
    }
    event.preventDefault();
    setIsDropTarget(false);
    const files = Array.from(event.dataTransfer.items)
      .filter(
        (item) =>
          item.kind === "file" && item.webkitGetAsEntry()?.isFile !== false,
      )
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);
    if (files.length > 0) {
      addFiles(files);
    }
  };

  return (
    <div
      className={"files" + (isDropTarget ? " drop-target" : "")}
      onDragOver={(event) => {
        if (isFileDrag(event)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "copy";
          setIsDropTarget(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setIsDropTarget(false);
        }
      }}
      onDrop={onDrop}
    >
      <div className="files-header">
        <h2 className="files-title">{t("title")}</h2>
        <button
          type="button"
          className="files-action"
          title={t("newFile")}
          aria-label={t("newFile")}
          onClick={() => setNameEntry({ initialName: "" })}
        >
          <i className="bi-file-earmark-plus" aria-hidden="true" />
        </button>
        <button
          type="button"
          className="files-action"
          title={t("addLocalFiles")}
          aria-label={t("addLocalFiles")}
          onClick={() =>
            chooseFile((fileList) => {
              if (fileList.length > 0) {
                addFiles(Array.from(fileList));
              }
            }, true)
          }
        >
          <i className="bi-folder2-open" aria-hidden="true" />
        </button>
      </div>
      <div className="files-body">
        <ul className="files-list">
          {renderItem(undefined)}
          {nameEntry !== undefined && nameEntry.id === undefined && (
            <li className="files-item">{nameInput}</li>
          )}
        </ul>
        {modules.length > 0 && (
          <>
            <h3 className="files-group">{t("modules")}</h3>
            <ul className="files-list">{modules.map(renderItem)}</ul>
          </>
        )}
        {dataFiles.length > 0 && (
          <>
            <h3 className="files-group">{t("data")}</h3>
            <ul className="files-list">{dataFiles.map(renderItem)}</ul>
          </>
        )}
        <p className="files-hint">{t("hint")}</p>
      </div>
    </div>
  );
}
