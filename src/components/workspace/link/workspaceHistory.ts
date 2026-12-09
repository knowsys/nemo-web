import { useEffect } from "react";
import { nanoid } from "nanoid";
import {
  InputFile,
  textInputFile,
} from "../../../InputFilesContext/InputFilesContext";
import { decodeWorkspace } from "./workspaceLink";

/**
 * A workspace as it was before something replaced it
 */
export interface WorkspaceSnapshot {
  program: string;
  inputs: InputFile[];
}

/**
 * The workspaces of entries of the history of this page, by the IDs in their states
 *
 * They hold what the link of an entry cannot, such as files too large for it.
 */
const snapshots = new Map<string, WorkspaceSnapshot>();

interface HistoryState {
  workspace?: string;
}

/**
 * Keeps the workspace in the history of the page before something replaces it, such as an
 * example, so that Back brings it back
 *
 * The current entry keeps the workspace, and a new entry follows it for the workspace to come,
 * whose link changes once the workspace has.
 */
export function keepWorkspaceInHistory(snapshot: WorkspaceSnapshot) {
  const id = nanoid();
  snapshots.set(id, snapshot);
  const state: HistoryState = { ...window.history.state, workspace: id };
  window.history.replaceState(state, "", window.location.href);
  window.history.pushState(null, "", window.location.href);
}

/**
 * Restores the workspace of an entry of the history as Back or Forward goes to it: the workspace
 * kept for the entry, or else that of its link
 */
export function useWorkspaceHistory(
  onRestore: (snapshot: WorkspaceSnapshot) => void,
) {
  useEffect(() => {
    const onPopState = async (event: PopStateEvent) => {
      const id = (event.state as HistoryState | null)?.workspace;
      const snapshot = id === undefined ? undefined : snapshots.get(id);
      if (snapshot !== undefined) {
        onRestore(snapshot);
        return;
      }
      try {
        const workspace = await decodeWorkspace(window.location.hash.slice(1));
        if (workspace !== undefined) {
          onRestore({
            program: workspace.program,
            inputs: workspace.files.map(({ name, text }) =>
              textInputFile(name, text),
            ),
          });
        }
      } catch (error) {
        console.warn("[useWorkspaceHistory] Cannot read the link", error);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [onRestore]);
}
