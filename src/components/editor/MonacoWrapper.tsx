import * as monaco from "monaco-editor";
import {
  forwardRef,
  MutableRefObject,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import "./MonacoWrapper.css";
import {
  createEditor,
  changeTheme,
  initializeServices,
  ModelText,
  openModel,
} from "./createMonacoEditor";

export interface MonacoWrapperImperativeHandle {
  /**
   * Once the editor shows the text under a URI, scrolls to a line of it and selects the line, or
   * with a column (from 1, in UTF-16 code units), moves the cursor there and focuses the editor
   */
  reveal: (uri: string, line: number, column?: number) => void;
  /** Moves the focus to the editor, so that the user can type */
  focus: () => void;
}

export interface MonacoWrapperProps {
  additionalMonacoOptions?: monaco.editor.IStandaloneEditorConstructionOptions;
  darkMode: boolean;
  /**
   * The texts of the editor: the one it shows, and those the language server sees beside it,
   * such as the modules a program uses
   *
   * The models of new texts open in this order. A text comes after the texts it uses,
   * so that the first check of it sees them.
   */
  files: ModelText[];
  /** The URI of the text the editor shows, or `undefined` to show none */
  activeUri: string | undefined;
  /** Called when a text changes in the editor, as the user types */
  onTextChange?: (uri: string, text: string) => void;
}

/**
 * The model of a text, with what the editor knows about it
 */
interface ModelEntry {
  model: monaco.editor.ITextModel;
  /** The text of the model as last given in `files` or reported by `onTextChange` */
  text: string;
  /**
   * The texts reported by `onTextChange` that `files` has not caught up with yet: until it does,
   * it may still give one of them, which is no change but an earlier state of the editor
   */
  reported: string[];
  contentListener: monaco.IDisposable;
  /** Where the text was scrolled to and the cursor was, when the editor last showed it */
  viewState?: monaco.editor.ICodeEditorViewState | null;
}

interface PendingReveal {
  uri: string;
  line: number;
  column?: number;
}

/**
 * Replaces the text of a model, as one edit that can be undone
 */
function replaceText(model: monaco.editor.ITextModel, text: string) {
  if (model.getValue() === text) {
    return;
  }
  model.pushStackElement();
  model.pushEditOperations(
    null,
    [{ range: model.getFullModelRange(), text }],
    () => null,
  );
  model.pushStackElement();
}

/**
 * Reveals the position that waits to be revealed, if the editor shows its text
 */
function revealPending(
  editor: monaco.editor.IStandaloneCodeEditor,
  models: Map<string, ModelEntry>,
  pendingRevealRef: MutableRefObject<PendingReveal | undefined>,
) {
  const pending = pendingRevealRef.current;
  if (pending === undefined) {
    return;
  }
  const model = models.get(pending.uri)?.model;
  if (model === undefined || editor.getModel() !== model) {
    return;
  }
  pendingRevealRef.current = undefined;
  if (pending.column !== undefined) {
    const position = model.validatePosition({
      lineNumber: pending.line,
      column: pending.column,
    });
    editor.setPosition(position);
    editor.revealPositionInCenterIfOutsideViewport(position);
    editor.focus();
    return;
  }
  editor.revealLineInCenter(pending.line);
  editor.setSelection({
    startLineNumber: pending.line,
    startColumn: 0,
    endLineNumber: pending.line + 1,
    endColumn: 0,
  });
}

/**
 * An editor for several texts, which shows one of them at a time
 *
 * Each text keeps its own undo history, and its scroll and cursor position
 * while the editor shows another one.
 *
 * See https://microsoft.github.io/monaco-editor/typedoc
 * See https://microsoft.github.io/monaco-editor/playground.html
 */
export const MonacoWrapper = forwardRef<
  MonacoWrapperImperativeHandle,
  MonacoWrapperProps
>(
  (
    { additionalMonacoOptions, darkMode, files, activeUri, onTextChange },
    ref,
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
    const modelsRef = useRef(new Map<string, ModelEntry>());
    const pendingRevealRef = useRef<PendingReveal | undefined>(undefined);
    // Set while the models are brought in line with `files`, whose changes are no edits
    const isSyncingRef = useRef(false);
    const onTextChangeRef = useRef(onTextChange);
    onTextChangeRef.current = onTextChange;
    // The editor is created asynchronously, in the theme of that moment
    const darkModeRef = useRef(darkMode);
    darkModeRef.current = darkMode;
    const [isEditorCreated, setIsEditorCreated] = useState(false);

    useImperativeHandle(
      ref,
      () => ({
        reveal(uri: string, line: number, column?: number) {
          pendingRevealRef.current = { uri, line, column };
          if (editorRef.current !== null) {
            revealPending(
              editorRef.current,
              modelsRef.current,
              pendingRevealRef,
            );
          }
        },
        focus() {
          editorRef.current?.focus();
        },
      }),
      [],
    );

    useEffect(() => {
      // Create editor if container is available
      if (containerRef === null || containerRef.current === null) {
        return;
      }

      const child = document.createElement("div");
      containerRef.current.replaceChildren(child);

      let editor: monaco.editor.IStandaloneCodeEditor | undefined;
      const models = modelsRef.current;
      let cleanedUp = false;

      const timeout = setTimeout(async function () {
        console.debug("[Editor] Creating Monaco editor");
        await initializeServices(darkModeRef.current);
        if (cleanedUp) {
          return;
        }
        editor = createEditor(child, additionalMonacoOptions);
        console.debug("[Editor] Created Monaco editor", editor);

        editorRef.current = editor;
        setIsEditorCreated(true);
      }, 0);

      return () => {
        // Clean up the editor
        console.debug("[Editor] Disposing Monaco editor");

        clearTimeout(timeout);
        cleanedUp = true;
        editor?.dispose();
        for (const entry of models.values()) {
          entry.contentListener.dispose();
          entry.model.dispose();
        }
        models.clear();
        editorRef.current = null;
        setIsEditorCreated(false);
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Bring the models in line with the texts, and show the active one
    useEffect(() => {
      const editor = editorRef.current;
      if (!isEditorCreated || editor === null) {
        return;
      }
      const models = modelsRef.current;

      isSyncingRef.current = true;
      try {
        for (const file of files) {
          const entry = models.get(file.uri);
          if (entry === undefined) {
            const model = openModel(file);
            const newEntry: ModelEntry = {
              model,
              text: file.text,
              reported: [],
              contentListener: model.onDidChangeContent(() => {
                if (isSyncingRef.current) {
                  return;
                }
                // Edits of other texts than the one shown come, for example, from renaming a symbol
                newEntry.text = model.getValue();
                newEntry.reported.push(newEntry.text);
                onTextChangeRef.current?.(file.uri, newEntry.text);
              }),
            };
            models.set(file.uri, newEntry);
          } else if (entry.text === file.text) {
            entry.reported = [];
          } else {
            const reportedIndex = entry.reported.indexOf(file.text);
            if (reportedIndex !== -1) {
              entry.reported = entry.reported.slice(reportedIndex + 1);
            } else {
              replaceText(entry.model, file.text);
              entry.text = file.text;
              entry.reported = [];
            }
          }
        }

        const active =
          activeUri === undefined ? undefined : models.get(activeUri);
        const shown = editor.getModel();
        if (shown !== (active?.model ?? null)) {
          for (const entry of models.values()) {
            if (entry.model === shown) {
              entry.viewState = editor.saveViewState();
            }
          }
          editor.setModel(active?.model ?? null);
          if (active?.viewState) {
            editor.restoreViewState(active.viewState);
          }
        }

        // The models of texts that are gone close last, when the editor no longer shows them
        const wanted = new Set(files.map((file) => file.uri));
        for (const [uri, entry] of models) {
          if (!wanted.has(uri)) {
            entry.contentListener.dispose();
            entry.model.dispose();
            models.delete(uri);
          }
        }
      } finally {
        isSyncingRef.current = false;
      }

      revealPending(editor, models, pendingRevealRef);
    }, [isEditorCreated, files, activeUri]);

    // Update editor theme when Redux state changes
    useEffect(() => {
      if (!isEditorCreated) {
        return;
      }

      changeTheme(darkMode);
    }, [isEditorCreated, darkMode]);

    return <div className="monaco-wrapper-container" ref={containerRef}></div>;
  },
);
