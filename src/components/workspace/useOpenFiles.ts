import { useCallback, useEffect, useRef, useState } from "react";
import type { InputFile } from "../../InputFilesContext/InputFilesContext";
import { isModuleFile } from "../../isModuleFile";
import { PROGRAM_ID } from "./files/files";

/**
 * The files open in the tabs of the editor, by their IDs
 */
export interface OpenFiles {
  /** The IDs of the open files, in the order of their tabs */
  openIds: string[];
  /** The ID of the file the editor shows */
  activeId: string;
  /**
   * Opens a file and shows it; a file that is not open yet gets a tab after the active one, or
   * the last tab
   */
  open: (id: string, position?: "afterActive" | "end") => void;
  /** Closes the tab of a file, but for the program's; a neighbour shows in place of the active one */
  close: (id: string) => void;
  reorder: (openIds: string[]) => void;
}

interface OpenFilesState {
  openIds: string[];
  activeId: string;
}

function isSameOrder(a: string[], b: string[]) {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * Keeps track of the files open in the editor
 *
 * Modules open as they are added: they are the files to edit. So do the files that ask for it,
 * such as those of an example. Other data files open only when the user opens them, so that adding
 * many of them does not flood the tabs. The tab of a removed file closes.
 */
export function useOpenFiles(inputs: InputFile[]): OpenFiles {
  const [state, setState] = useState<OpenFilesState>({
    openIds: [PROGRAM_ID],
    activeId: PROGRAM_ID,
  });
  const knownIdsRef = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const ids = new Set(inputs.map((input) => input.id));
    const addedToOpen = inputs
      .filter(
        (input) =>
          !knownIdsRef.current.has(input.id) &&
          (isModuleFile(input.resource) || input.isOpenedWhenAdded),
      )
      .map((input) => input.id);
    knownIdsRef.current = ids;
    setState((previous) => {
      const kept = previous.openIds.filter(
        (id) => id === PROGRAM_ID || ids.has(id),
      );
      const openIds = kept.concat(
        addedToOpen.filter((id) => !kept.includes(id)),
      );
      const activeId = openIds.includes(previous.activeId)
        ? previous.activeId
        : PROGRAM_ID;
      return isSameOrder(openIds, previous.openIds) &&
        activeId === previous.activeId
        ? previous
        : { openIds, activeId };
    });
  }, [inputs]);

  const open = useCallback(
    (id: string, position: "afterActive" | "end" = "afterActive") =>
      setState(({ openIds, activeId }) => {
        if (openIds.includes(id)) {
          return { openIds, activeId: id };
        }
        const next = [...openIds];
        next.splice(
          position === "end" ? openIds.length : openIds.indexOf(activeId) + 1,
          0,
          id,
        );
        return { openIds: next, activeId: id };
      }),
    [],
  );

  const close = useCallback(
    (id: string) =>
      setState((previous) => {
        const index = previous.openIds.indexOf(id);
        if (id === PROGRAM_ID || index === -1) {
          return previous;
        }
        const openIds = previous.openIds.filter((openId) => openId !== id);
        const activeId =
          previous.activeId === id
            ? openIds[Math.min(index, openIds.length - 1)]
            : previous.activeId;
        return { openIds, activeId };
      }),
    [],
  );

  const reorder = useCallback(
    (openIds: string[]) => setState((previous) => ({ ...previous, openIds })),
    [],
  );

  // Until the effect catches up, the files that are gone are left out already
  const ids = new Set(inputs.map((input) => input.id));
  const openIds = state.openIds.filter(
    (id) => id === PROGRAM_ID || ids.has(id),
  );
  const activeId = openIds.includes(state.activeId)
    ? state.activeId
    : PROGRAM_ID;

  return { openIds, activeId, open, close, reorder };
}
