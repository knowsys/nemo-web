import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { Spinner } from "react-bootstrap";
import { useAppDispatch, useAppSelector } from "../../store";
import "./Editor.css";
import { programInfoSlice } from "../../store/programInfo";
import { selectDarkMode } from "../../store/preferences/selectors/selectDarkMode";
import { selectProgramText } from "../../store/programInfo/selectors/selectProgramText";
import { LazyMonacoWrapper } from "./LazyMonacoWrapper";
import { DefaultSuspense } from "../DefaultSuspense";
import {
  NevBroadcastChannelHandler,
  useNevBroadcastChannelListener,
} from "../../NevBroadcastChannel";
import { useNemoWorkerRef } from "../../NemoWorkerContext/NemoWorkerContext";
import { MonacoWrapperImperativeHandle } from "./MonacoWrapper";
import type { ModelText } from "./createMonacoEditor";
import {
  textInputFile,
  useInputFiles,
  withText,
} from "../../InputFilesContext/InputFilesContext";
import { isModuleFile } from "../../isModuleFile";
import { useFileTooltip } from "../../useFileTooltip";
import { EditorTab, EditorTabs } from "./EditorTabs";
import { fileIconOf } from "./fileIconOf";
import {
  PROGRAM_ID,
  PROGRAM_RESOURCE,
  PROGRAM_URI,
  uriOf,
} from "../workspace/files/files";
import type { OpenFiles } from "../workspace/useOpenFiles";
import { readText } from "../../readText";
import type { LeftOutFiles } from "../workspace/link/useWorkspaceLink";
import { FileNameInput } from "../workspace/files/FileNameInput";

/**
 * The size up to which the editor shows a file, in bytes
 */
const MAX_SHOWN_SIZE = 5_000_000;

/**
 * Why the editor does not show an input file
 */
type Unshown = "reading" | "binary" | "large" | "duplicate";

function languageOf(resource: string) {
  return isModuleFile(resource) ? "nemo" : "plaintext";
}

export interface EditorProps {
  openFiles: OpenFiles;
  /** The files the link of the page leaves out */
  leftOut: LeftOutFiles;
  isSidebarShown: boolean;
  onToggleSidebar: () => void;
}

export interface EditorHandle {
  /**
   * Opens the program, or the input file of a resource, and moves the cursor to a line and column
   * of it (from 1, the column in UTF-16 code units)
   */
  reveal: (resource: string | undefined, line: number, column: number) => void;
  /** Moves the focus to the editor, so that the user can type */
  focus: () => void;
}

export const Editor = forwardRef<EditorHandle, EditorProps>(function Editor(
  { openFiles, leftOut, isSidebarShown, onToggleSidebar },
  ref,
) {
  const { t } = useTranslation("editor");
  const fileTooltip = useFileTooltip();
  const dispatch = useAppDispatch();

  const darkMode = useAppSelector(selectDarkMode);
  const programText = useAppSelector(selectProgramText);

  const workerRef = useNemoWorkerRef();
  const { inputs, setInputs } = useInputFiles();

  const editorRef = useRef<MonacoWrapperImperativeHandle>(null);
  const newFileButtonRef = useRef<HTMLButtonElement>(null);
  const [isNamingNewFile, setIsNamingNewFile] = useState(false);

  const [binaryFiles, setBinaryFiles] = useState<ReadonlySet<File>>(
    () => new Set(),
  );

  // The texts of the editor: the input files it has read, of which the language server
  // resolves `@use` to the modules, and then the program. An input file under the name of
  // an earlier one is left out.
  const { files, duplicates } = useMemo(() => {
    const uris = new Set([PROGRAM_URI]);
    const files: ModelText[] = [];
    const duplicates = new Set<string>();
    for (const input of inputs) {
      const uri = uriOf(input.resource);
      if (uris.has(uri)) {
        duplicates.add(input.id);
        continue;
      }
      uris.add(uri);
      if (input.text !== undefined) {
        files.push({
          uri,
          text: input.text,
          language: languageOf(input.resource),
        });
      }
    }
    files.push({ uri: PROGRAM_URI, text: programText, language: "nemo" });
    return { files, duplicates };
  }, [inputs, programText]);

  const { open, close, reorder } = openFiles;

  useImperativeHandle(
    ref,
    () => ({
      reveal(resource, line, column) {
        const input =
          resource === undefined
            ? undefined
            : inputs.find((input) => input.resource === resource);
        if (resource !== undefined && input === undefined) {
          return;
        }
        // The position is revealed once the editor shows the file
        open(input?.id ?? PROGRAM_ID);
        editorRef.current?.reveal(
          input === undefined ? PROGRAM_URI : uriOf(input.resource),
          line,
          column,
        );
      },
      focus() {
        editorRef.current?.focus();
      },
    }),
    [inputs, open],
  );
  const activeInput = inputs.find((input) => input.id === openFiles.activeId);
  const unshown: Unshown | undefined =
    activeInput === undefined
      ? undefined
      : duplicates.has(activeInput.id)
        ? "duplicate"
        : activeInput.text !== undefined
          ? undefined
          : binaryFiles.has(activeInput.file)
            ? "binary"
            : activeInput.file.size > MAX_SHOWN_SIZE
              ? "large"
              : "reading";
  const activeUri =
    activeInput === undefined
      ? PROGRAM_URI
      : unshown === undefined
        ? uriOf(activeInput.resource)
        : undefined;

  // Read an input file as its tab opens
  const fileToRead = unshown === "reading" ? activeInput?.file : undefined;
  useEffect(() => {
    if (fileToRead === undefined) {
      return;
    }
    readText(fileToRead).then(
      (text) => {
        if (text === undefined) {
          setBinaryFiles((current) => new Set(current).add(fileToRead));
          return;
        }
        setInputs((current) =>
          current.map((input) =>
            input.file === fileToRead && input.text === undefined
              ? { ...input, text }
              : input,
          ),
        );
      },
      (error) => {
        console.warn("[Editor] Error while reading input file", error);
        setBinaryFiles((current) => new Set(current).add(fileToRead));
      },
    );
  }, [fileToRead, setInputs]);

  const onTextChange = useCallback(
    (uri: string, text: string) => {
      if (uri === PROGRAM_URI) {
        dispatch(programInfoSlice.actions.setProgramText(text));
        return;
      }
      setInputs((current) => {
        const index = current.findIndex(
          (input) => uriOf(input.resource) === uri,
        );
        if (index === -1 || current[index].text === text) {
          return current;
        }
        return current.map((input, inputIndex) =>
          inputIndex === index ? withText(input, text) : input,
        );
      });
    },
    [dispatch, setInputs],
  );

  // A new file gets the last tab, where its name was entered
  const onNewFileNamed = (name: string | undefined) => {
    setIsNamingNewFile(false);
    if (name !== undefined) {
      const input = textInputFile(name, "");
      setInputs((current) => [...current, input]);
      open(input.id, "end");
    }
    // Unless the user moved the focus elsewhere, it goes to the new file, or back to the button
    setTimeout(() => {
      if (
        document.activeElement === null ||
        document.activeElement === document.body
      ) {
        if (name !== undefined) {
          editorRef.current?.focus();
        } else {
          newFileButtonRef.current?.focus();
        }
      }
    });
  };

  const tabs: EditorTab[] = openFiles.openIds.map((id) => {
    const input = inputs.find((input) => input.id === id);
    return input === undefined
      ? { id: PROGRAM_ID, label: t("program"), icon: "file-earmark-code" }
      : {
          id,
          label: input.resource,
          icon: fileIconOf(input.resource),
          title: fileTooltip(input.resource),
          closable: true,
        };
  });

  // request notification permission
  useEffect(() => {
    if (Notification.permission === "default") {
      Notification.requestPermission();
    }
  }, []);

  // Jump to line in editor when Nev requests it
  const jumpToRuleHandler: NevBroadcastChannelHandler<{ id: number }, string> =
    useCallback(
      async ({ id: ruleId }) => {
        if (!workerRef?.current) {
          throw "Cannot process message. Reasoning was not performed.";
        }

        // The rule is written in the program, or in a module among the input files
        const location = await workerRef.current.getRuleLocation(ruleId);
        const isInProgram = location?.file === PROGRAM_RESOURCE;
        const input = isInProgram
          ? undefined
          : inputs.find(({ resource }) => resource === location?.file);
        if (location === undefined || (!isInProgram && input === undefined)) {
          throw "The target Rule Id was not found in the program.";
        }

        // briefly change window title
        const originalTitle = document.title;
        document.title = `[!] ${originalTitle}`;
        setTimeout(() => {
          document.title = originalTitle;
        }, 2000);

        // send notification if allowed
        if (Notification.permission === "granted") {
          const notification = new Notification("Rule Highlighted", {
            body: "The rule has been highlighted in the editor.",
          });
          notification.addEventListener("click", () => window.focus());
        }

        // The line is revealed once the editor shows the file
        open(input?.id ?? PROGRAM_ID);
        editorRef.current?.reveal(
          input === undefined ? PROGRAM_URI : uriOf(input.resource),
          location.line,
        );

        // Nev expects some kind of response...
        return "Successfully jumped to line";
      },
      [workerRef, inputs, open],
    );
  useNevBroadcastChannelListener<{ id: number }, string>(
    "jumpToRule",
    jumpToRuleHandler,
  );

  return (
    <div className="editor-area">
      <EditorTabs
        tabs={tabs}
        activeId={openFiles.activeId}
        onSelect={open}
        onClose={close}
        onReorder={reorder}
        start={
          <button
            type="button"
            className="editor-tabs-start"
            title={isSidebarShown ? t("hideFiles") : t("showFiles")}
            aria-label={
              isSidebarShown
                ? t("hideFiles")
                : leftOut.size > 0
                  ? t("showFilesLeftOut", {
                      count: inputs.length,
                      leftOut: leftOut.size,
                    })
                  : inputs.length > 0
                    ? t("showFilesCount", { count: inputs.length })
                    : t("showFiles")
            }
            aria-expanded={isSidebarShown}
            aria-controls="workspace-sidebar"
            onClick={onToggleSidebar}
          >
            <i
              className={
                isSidebarShown ? "bi-layout-sidebar-inset" : "bi-layout-sidebar"
              }
              aria-hidden="true"
            />
            {/* While the files are hidden, how many input files there are, so that they are not missed */}
            {!isSidebarShown && inputs.length > 0 && (
              <span
                className={
                  "editor-tabs-start-count" +
                  (leftOut.size > 0 ? " is-warning" : "")
                }
                aria-hidden="true"
              >
                {inputs.length}
              </span>
            )}
          </button>
        }
        end={
          isNamingNewFile ? (
            <FileNameInput
              initialName=""
              onDone={onNewFileNamed}
              className="editor-tabs-name-entry"
            />
          ) : (
            <button
              ref={newFileButtonRef}
              type="button"
              className="editor-tabs-end"
              title={t("files:newFile")}
              aria-label={t("files:newFile")}
              onClick={() => setIsNamingNewFile(true)}
            >
              <i className="bi-plus-lg" aria-hidden="true" />
            </button>
          )
        }
      />
      <div className="editor-content">
        <DefaultSuspense>
          <LazyMonacoWrapper
            ref={editorRef}
            darkMode={darkMode}
            files={files}
            activeUri={activeUri}
            onTextChange={onTextChange}
          />
        </DefaultSuspense>
        {unshown !== undefined && (
          <div className="editor-unshown">
            {unshown === "reading" ? (
              <Spinner animation="border" role="status">
                <span className="visually-hidden">{t("readingFile")}</span>
              </Spinner>
            ) : (
              <p>
                {unshown === "binary"
                  ? t("binaryFile")
                  : unshown === "large"
                    ? t("largeFile", {
                        size: `${MAX_SHOWN_SIZE / 1_000_000} MB`,
                      })
                    : t("duplicateFile")}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
