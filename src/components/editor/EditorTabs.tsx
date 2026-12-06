import "./EditorTabs.css";
import {
  DragEvent,
  KeyboardEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";

export interface EditorTab {
  id: string;
  label: string;
  /** The name of the Bootstrap icon of the tab */
  icon: string;
  /** Shown when the pointer rests on the tab, such as how a program reads the file */
  title?: string;
  closable?: boolean;
}

export interface EditorTabsProps {
  tabs: EditorTab[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose?: (id: string) => void;
  /** Called with the IDs of the tabs in their new order; without it, the tabs stay in place */
  onReorder?: (ids: string[]) => void;
  /** Shown before the tabs */
  start?: ReactNode;
  /** Shown right after the last tab, such as a button that adds one */
  end?: ReactNode;
}

/**
 * Where a dragged tab would go: before or after another one
 */
interface DropTarget {
  id: string;
  side: "before" | "after";
}

/**
 * Returns the IDs with one moved before or after another
 */
function moved(ids: string[], id: string, { id: targetId, side }: DropTarget) {
  if (id === targetId) {
    return ids;
  }
  const rest = ids.filter((other) => other !== id);
  const index = rest.indexOf(targetId) + (side === "after" ? 1 : 0);
  return [...rest.slice(0, index), id, ...rest.slice(index)];
}

/**
 * The tabs of the files of an editor
 */
export function EditorTabs({
  tabs,
  activeId,
  onSelect,
  onClose,
  onReorder,
  start,
  end,
}: EditorTabsProps) {
  const { t } = useTranslation("editor");

  const listRef = useRef<HTMLUListElement>(null);
  const [draggedId, setDraggedId] = useState<string | undefined>();
  const [dropTarget, setDropTarget] = useState<DropTarget | undefined>();

  const ids = tabs.map((tab) => tab.id);

  const focusTab = (id: string) =>
    listRef.current
      ?.querySelector<HTMLElement>(`[data-tab-id="${CSS.escape(id)}"]`)
      ?.focus();

  // Scroll the active tab into view
  useEffect(() => {
    const list = listRef.current;
    const tab = list?.querySelector<HTMLElement>(".editor-tab.active");
    if (!list || !tab) {
      return;
    }
    if (tab.offsetLeft < list.scrollLeft) {
      list.scrollLeft = tab.offsetLeft;
    } else if (
      tab.offsetLeft + tab.offsetWidth >
      list.scrollLeft + list.clientWidth
    ) {
      list.scrollLeft = tab.offsetLeft + tab.offsetWidth - list.clientWidth;
    }
  }, [activeId, tabs.length]);

  const onTabKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const tab = tabs[index];
    const isMove =
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      (event.key === "PageUp" || event.key === "PageDown");
    if (isMove && onReorder !== undefined) {
      event.preventDefault();
      const target = tabs[index + (event.key === "PageUp" ? -1 : 1)];
      if (target !== undefined) {
        onReorder(
          moved(ids, tab.id, {
            id: target.id,
            side: event.key === "PageUp" ? "before" : "after",
          }),
        );
      }
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const step = event.key === "ArrowRight" ? 1 : tabs.length - 1;
      const next = tabs[(index + step) % tabs.length];
      onSelect(next.id);
      focusTab(next.id);
    } else if (
      (event.key === "Enter" || event.key === " ") &&
      tab.id !== activeId
    ) {
      event.preventDefault();
      onSelect(tab.id);
    }
  };

  const endDrag = () => {
    setDraggedId(undefined);
    setDropTarget(undefined);
  };

  const onTabDragOver = (event: DragEvent<HTMLElement>, id: string) => {
    if (draggedId === undefined) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    const rect = event.currentTarget.getBoundingClientRect();
    const side =
      event.clientX < rect.left + rect.width / 2 ? "before" : "after";
    if (dropTarget?.id !== id || dropTarget.side !== side) {
      setDropTarget({ id, side });
    }
  };

  const onDrop = (event: DragEvent<HTMLElement>) => {
    if (draggedId === undefined) {
      return;
    }
    event.preventDefault();
    if (dropTarget !== undefined && onReorder !== undefined) {
      onReorder(moved(ids, draggedId, dropTarget));
    }
    endDrag();
  };

  return (
    <div
      className="editor-tabs"
      // Beyond the last tab, a dragged tab goes to the end
      onDragOver={(event) => {
        if (draggedId === undefined || tabs.length === 0) {
          return;
        }
        event.preventDefault();
        const last = tabs[tabs.length - 1].id;
        if (dropTarget?.id !== last || dropTarget.side !== "after") {
          setDropTarget({ id: last, side: "after" });
        }
      }}
      onDrop={onDrop}
    >
      {start}
      <ul className="editor-tabs-list" role="tablist" ref={listRef}>
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeId;
          const isClosable = tab.closable && onClose !== undefined;
          return (
            <li
              key={tab.id}
              className={
                "editor-tab" +
                (isActive ? " active" : "") +
                (tab.id === draggedId ? " dragged" : "") +
                (dropTarget?.id === tab.id && draggedId !== tab.id
                  ? " drop-" + dropTarget.side
                  : "")
              }
              role="presentation"
              draggable={onReorder !== undefined}
              onDragStart={(event) => {
                event.dataTransfer.setData("text/plain", tab.label);
                event.dataTransfer.effectAllowed = "move";
                setDraggedId(tab.id);
              }}
              onDragOver={(event) => onTabDragOver(event, tab.id)}
              onDragEnd={endDrag}
              // The middle button closes a tab, as in browsers
              onMouseDown={(event) => {
                if (event.button === 1 && isClosable) {
                  event.preventDefault();
                }
              }}
              onAuxClick={(event) => {
                if (event.button === 1 && isClosable) {
                  onClose!(tab.id);
                }
              }}
            >
              {/* No button, which some browsers do not let drag */}
              <div
                role="tab"
                className="editor-tab-label"
                aria-selected={isActive}
                tabIndex={isActive ? 0 : -1}
                data-tab-id={tab.id}
                title={tab.title}
                onClick={() => onSelect(tab.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
              >
                <i className={"bi-" + tab.icon} aria-hidden="true" />
                {tab.label}
              </div>
              {isClosable && (
                <button
                  type="button"
                  className="editor-tab-close"
                  title={t("closeTab")}
                  aria-label={t("closeTabNamed", {
                    name: tab.label,
                    interpolation: { escapeValue: false },
                  })}
                  onClick={() => onClose!(tab.id)}
                >
                  <i className="bi-x" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {end}
    </div>
  );
}
