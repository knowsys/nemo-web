import "./Workspace.css";
import { KeyboardEvent, PointerEvent, useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Editor, EditorHandle } from "../editor/Editor";
import { ExecutionPanel } from "../executionPanel/ExecutionPanel";
import { FilesSidebar } from "../files/FilesSidebar";
import {
  inputFileOf,
  textInputFile,
  useInputFiles,
} from "../../InputFilesContext/InputFilesContext";
import { useStoredState } from "../../useStoredState";
import { followDrag } from "./followDrag";
import { isPanelLayout, PanelLayout } from "./PanelLayout";
import { useOpenFiles } from "./useOpenFiles";
import { LinkWarnings } from "./LinkWarnings";
import { useAppDispatch, useAppSelector } from "../../store";
import { programInfoSlice } from "../../store/programInfo";
import { selectProgramText } from "../../store/programInfo/selectors/selectProgramText";
import { useWorkspaceLink } from "../../workspaceLink/useWorkspaceLink";
import {
  useWorkspaceHistory,
  WorkspaceSnapshot,
} from "../../workspaceLink/workspaceHistory";

/** The least height of the output panel, in pixels: dragged lower, it collapses to its header */
const MIN_PANEL_HEIGHT = 100;

/** The least height that resizing the output panel leaves to the editor, in pixels */
const MIN_EDITOR_HEIGHT = 120;

const DEFAULT_PANEL_HEIGHT = 300;

/** The least width of the files, in pixels: dragged narrower, they hide */
const MIN_SIDEBAR_WIDTH = 160;

/** The least width that resizing the files leaves to the editor, in pixels */
const MIN_EDITOR_WIDTH = 320;

const DEFAULT_SIDEBAR_WIDTH = 240;

/** How far the arrow keys resize, in pixels */
const KEYBOARD_STEP = 24;

function isPanelHeight(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= MIN_PANEL_HEIGHT
  );
}

function isSidebarWidth(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= MIN_SIDEBAR_WIDTH
  );
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

export interface WorkspaceProps {
  /** Whether the page opened with a link it could not read */
  isLinkDamaged: boolean;
}

/**
 * The files beside the editor above the output panel, all of which the user can resize and hide
 *
 * The workspace is kept in the link of the page, as far as it fits.
 */
export function Workspace({ isLinkDamaged }: WorkspaceProps) {
  const { t } = useTranslation("executionPanel");
  const { inputs, setInputs } = useInputFiles();
  const openFiles = useOpenFiles(inputs);
  const dispatch = useAppDispatch();
  const programText = useAppSelector(selectProgramText);
  const leftOut = useWorkspaceLink(programText, inputs);

  // Back and Forward bring back the workspace of their entry, such as the one an example replaced.
  // The input files come first, so that the editor knows the modules among them.
  useWorkspaceHistory(
    useCallback(
      ({ program, inputs }: WorkspaceSnapshot) => {
        setInputs(inputs);
        dispatch(programInfoSlice.actions.setProgramText(program));
      },
      [setInputs, dispatch],
    ),
  );

  const editorRef = useRef<EditorHandle>(null);

  // A file that the program reads but that is missing, added from its error
  const addFile = async (resource: string, file?: File) => {
    const input =
      file === undefined
        ? textInputFile(resource, "")
        : await inputFileOf(resource, file);
    setInputs((current) => [...current, input]);
    openFiles.open(input.id, "end");
    if (file === undefined) {
      editorRef.current?.focus();
    }
  };

  const workspaceRef = useRef<HTMLElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const [panelHeight, setPanelHeight] = useStoredState(
    "nemo-web.panelHeight",
    DEFAULT_PANEL_HEIGHT,
    isPanelHeight,
  );
  const [layout, setLayout] = useStoredState<PanelLayout>(
    "nemo-web.panelLayout",
    "normal",
    isPanelLayout,
  );
  const [sidebarWidth, setSidebarWidth] = useStoredState(
    "nemo-web.sidebarWidth",
    DEFAULT_SIDEBAR_WIDTH,
    isSidebarWidth,
  );
  const [isSidebarShown, setIsSidebarShown] = useStoredState(
    "nemo-web.sidebarShown",
    false,
    isBoolean,
  );

  // --- The height of the output panel ---

  /**
   * Returns the greatest height of the panel that leaves the editor its least height
   */
  const maxPanelHeight = (resizer: HTMLElement) =>
    (mainRef.current?.clientHeight ?? Infinity) -
    resizer.offsetHeight -
    MIN_EDITOR_HEIGHT;

  const onPanelResizerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const main = mainRef.current;
    if (event.button !== 0 || main === null) {
      return;
    }
    event.preventDefault();
    const resizer = event.currentTarget;

    // The panel starts where the resizer ends, which stays where the pointer grabbed it
    const mainBottom = main.getBoundingClientRect().bottom;
    const grabOffset = resizer.getBoundingClientRect().bottom - event.clientY;
    // Dragged closer to its header than to its least height, the panel collapses
    const headerHeight =
      panelRef.current
        ?.querySelector(".execution-panel-header")
        ?.getBoundingClientRect().height ?? 0;
    const minHeight = Math.max(MIN_PANEL_HEIGHT, headerHeight);
    const collapseBelow = (headerHeight + minHeight) / 2;
    const maxHeight = maxPanelHeight(resizer);

    followDrag(event, (moveEvent) => {
      const height = mainBottom - moveEvent.clientY - grabOffset;
      if (height < collapseBelow) {
        setLayout("collapsed");
        return;
      }
      setPanelHeight(
        Math.round(Math.max(minHeight, Math.min(height, maxHeight))),
      );
      setLayout("normal");
    });
  };

  const togglePanel = () =>
    setLayout(layout === "collapsed" ? "normal" : "collapsed");

  const onPanelResizerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      togglePanel();
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const step = event.key === "ArrowUp" ? KEYBOARD_STEP : -KEYBOARD_STEP;
      if (layout === "collapsed") {
        if (step > 0) {
          setLayout("normal");
        }
        return;
      }
      const height = Math.min(
        panelHeight + step,
        maxPanelHeight(event.currentTarget),
      );
      if (height < MIN_PANEL_HEIGHT) {
        if (step < 0) {
          setLayout("collapsed");
        }
        return;
      }
      setPanelHeight(height);
    }
  };

  // --- The width of the files ---

  /**
   * Returns the greatest width of the files that leaves the editor its least width
   */
  const maxSidebarWidth = (resizer: HTMLElement) =>
    (workspaceRef.current?.clientWidth ?? Infinity) -
    resizer.offsetWidth -
    MIN_EDITOR_WIDTH;

  const onSidebarResizerPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const workspace = workspaceRef.current;
    if (event.button !== 0 || workspace === null) {
      return;
    }
    event.preventDefault();
    const resizer = event.currentTarget;
    const workspaceLeft = workspace.getBoundingClientRect().left;
    const grabOffset = event.clientX - resizer.getBoundingClientRect().left;
    const maxWidth = maxSidebarWidth(resizer);

    followDrag(event, (moveEvent) => {
      const width = moveEvent.clientX - grabOffset - workspaceLeft;
      if (width < MIN_SIDEBAR_WIDTH / 2) {
        setIsSidebarShown(false);
        return;
      }
      setSidebarWidth(
        Math.round(Math.max(MIN_SIDEBAR_WIDTH, Math.min(width, maxWidth))),
      );
      setIsSidebarShown(true);
    });
  };

  const onSidebarResizerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setIsSidebarShown(false);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const step = event.key === "ArrowRight" ? KEYBOARD_STEP : -KEYBOARD_STEP;
      const width = Math.min(
        sidebarWidth + step,
        maxSidebarWidth(event.currentTarget),
      );
      if (width < MIN_SIDEBAR_WIDTH) {
        if (step < 0) {
          setIsSidebarShown(false);
        }
        return;
      }
      setSidebarWidth(width);
    }
  };

  return (
    <main ref={workspaceRef} className="workspace">
      <aside
        id="workspace-sidebar"
        className="workspace-sidebar"
        style={{ width: sidebarWidth }}
        hidden={!isSidebarShown}
      >
        <FilesSidebar openFiles={openFiles} leftOut={leftOut} />
      </aside>
      {isSidebarShown && (
        <div
          className="workspace-resizer workspace-resizer-vertical"
          role="separator"
          aria-orientation="vertical"
          aria-controls="workspace-sidebar"
          aria-label={t("files:resizeSidebar")}
          aria-valuenow={sidebarWidth}
          aria-valuemin={0}
          title={t("files:resizeSidebar")}
          tabIndex={0}
          onPointerDown={onSidebarResizerPointerDown}
          onDoubleClick={() => setIsSidebarShown(false)}
          onKeyDown={onSidebarResizerKeyDown}
        />
      )}
      <div ref={mainRef} className={"workspace-main workspace-" + layout}>
        <section className="workspace-editor">
          <Editor
            ref={editorRef}
            openFiles={openFiles}
            leftOut={leftOut}
            isSidebarShown={isSidebarShown}
            onToggleSidebar={() => setIsSidebarShown(!isSidebarShown)}
          />
        </section>
        <div
          className="workspace-resizer workspace-resizer-horizontal"
          role="separator"
          aria-orientation="horizontal"
          aria-controls="workspace-panel"
          aria-label={t("resizePanel")}
          aria-valuenow={layout === "collapsed" ? 0 : panelHeight}
          aria-valuemin={0}
          title={t("resizePanel")}
          tabIndex={0}
          onPointerDown={onPanelResizerPointerDown}
          onDoubleClick={togglePanel}
          onKeyDown={onPanelResizerKeyDown}
        />
        <section
          ref={panelRef}
          id="workspace-panel"
          className="workspace-panel"
          style={layout === "normal" ? { height: panelHeight } : undefined}
        >
          <ExecutionPanel
            layout={layout}
            onLayoutChange={setLayout}
            onReveal={(resource, line, column) =>
              editorRef.current?.reveal(resource, line, column)
            }
            onAddFile={addFile}
          />
        </section>
      </div>
      <LinkWarnings
        leftOut={leftOut}
        inputs={inputs}
        isLinkDamaged={isLinkDamaged}
        isSidebarShown={isSidebarShown}
        onShowFiles={() => setIsSidebarShown(true)}
      />
    </main>
  );
}
