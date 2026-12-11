import {
  KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Form } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { fetchExampleFile } from "./exampleTexts";
import {
  ListedExample,
  ListedGroup,
  listedExamples,
  listedParts,
} from "./files/listOfExamples";
import { ExampleMatch, matchExample, searchWords } from "./searchExamples";

export interface ExampleListProps {
  current: ListedExample;
  onSelect: (example: ListedExample) => void;
  /** The groups whose examples are shown while nothing is searched */
  openGroups: ReadonlySet<ListedGroup>;
  onToggleGroup: (group: ListedGroup) => void;
}

/**
 * The texts of the programs of all examples, by the paths of the programs
 */
type ProgramTexts = ReadonlyMap<string, string>;

/**
 * Fetches the programs of all examples; a program that cannot be fetched is left out
 */
async function fetchProgramTexts(): Promise<ProgramTexts> {
  const texts = new Map<string, string>();
  await Promise.all(
    listedExamples.map(async ({ example }) => {
      try {
        texts.set(example.program, await fetchExampleFile(example.program));
      } catch (error) {
        console.warn(`[ExampleList] Cannot search ${example.program}`, error);
      }
    }),
  );
  return texts;
}

/**
 * The examples by parts and groups, with a field to search them
 *
 * While a search is entered, the list shows the examples that match it, in all their groups.
 */
export function ExampleList({
  current,
  onSelect,
  openGroups,
  onToggleGroup,
}: ExampleListProps) {
  const { t } = useTranslation("examples");

  const [query, setQuery] = useState("");
  const words = useMemo(() => searchWords(query), [query]);
  const isSearching = words.length > 0;

  // The programs are fetched when the first search needs them
  const [programTexts, setProgramTexts] = useState<ProgramTexts>();
  const isFetchStarted = useRef(false);
  useEffect(() => {
    if (!isSearching || isFetchStarted.current) {
      return;
    }
    isFetchStarted.current = true;
    fetchProgramTexts().then(setProgramTexts);
  }, [isSearching]);

  const matches = useMemo(() => {
    const matches = new Map<ListedExample, ExampleMatch>();
    for (const listed of listedExamples) {
      const match = isSearching
        ? matchExample(listed, words, programTexts?.get(listed.example.program))
        : {};
      if (match !== undefined) {
        matches.set(listed, match);
      }
    }
    return matches;
  }, [isSearching, words, programTexts]);

  // The current example stays in view, and keeps the focus if the list has it
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const body = bodyRef.current;
    const entry = body?.querySelector<HTMLElement>("[aria-current='true']");
    if (body == null || entry == null) {
      return;
    }
    entry.scrollIntoView({ block: "nearest" });
    const focused = document.activeElement;
    if (
      focused !== entry &&
      body.contains(focused) &&
      focused?.hasAttribute("data-example")
    ) {
      entry.focus();
    }
  }, [current, matches, openGroups]);

  /**
   * Moves the selection to the next or previous example that the list has
   */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      (event.key !== "ArrowDown" && event.key !== "ArrowUp") ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    const candidates = listedExamples.filter((listed) => matches.has(listed));
    const next =
      event.key === "ArrowDown"
        ? candidates.find((listed) => listed.index > current.index)
        : candidates.reverse().find((listed) => listed.index < current.index);
    if (next !== undefined) {
      onSelect(next);
    }
  }

  return (
    <div className="examples-list" onKeyDown={handleKeyDown}>
      <Form.Control
        type="search"
        size="sm"
        className="examples-search"
        placeholder={t("search")}
        aria-label={t("search")}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          // Escape empties the field first; the window closes on the next one
          if (event.key === "Escape" && query !== "") {
            event.preventDefault();
            setQuery("");
          }
        }}
      />
      <div className="examples-list-body" ref={bodyRef}>
        {matches.size === 0 && (
          <p className="examples-no-match">{t("noMatch")}</p>
        )}
        {listedParts.map(({ part, groups }) => {
          const shownGroups = groups.filter((group) =>
            group.examples.some((listed) => matches.has(listed)),
          );
          if (shownGroups.length === 0) {
            return null;
          }
          return (
            <section key={part.name}>
              <h6 className="examples-part-name">{part.name}</h6>
              {shownGroups.map((group) => (
                <ExampleGroupItems
                  key={group.group.name}
                  group={group}
                  matches={matches}
                  isOpen={isSearching || openGroups.has(group)}
                  onToggle={
                    isSearching ? undefined : () => onToggleGroup(group)
                  }
                  current={current}
                  onSelect={onSelect}
                />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}

interface ExampleGroupItemsProps {
  group: ListedGroup;
  /** The examples that the list shows, with the line to show for each, if any */
  matches: ReadonlyMap<ListedExample, ExampleMatch>;
  isOpen: boolean;
  /** Without it, the group cannot be folded */
  onToggle: (() => void) | undefined;
  current: ListedExample;
  onSelect: (example: ListedExample) => void;
}

/**
 * A group of the list: its name, which folds it, and its examples
 */
function ExampleGroupItems({
  group,
  matches,
  isOpen,
  onToggle,
  current,
  onSelect,
}: ExampleGroupItemsProps) {
  const { t } = useTranslation("examples");
  const entriesId = useId();
  const shown = group.examples.filter((listed) => matches.has(listed));

  return (
    <div className="examples-group">
      <button
        type="button"
        className="examples-group-toggle"
        aria-expanded={isOpen}
        aria-controls={entriesId}
        disabled={onToggle === undefined}
        onClick={onToggle}
      >
        <i
          className={isOpen ? "bi-chevron-down" : "bi-chevron-right"}
          aria-hidden="true"
        />
        {group.number !== undefined && (
          <span className="examples-number">{group.number}</span>
        )}
        <span className="examples-group-name">{group.group.name}</span>
        <span className="examples-group-count">{shown.length}</span>
      </button>
      <ul id={entriesId} className="examples-entries" hidden={!isOpen}>
        {shown.map((listed) => {
          const { example, number } = listed;
          const line = matches.get(listed)?.line;
          return (
            <li key={example.program}>
              <button
                type="button"
                className="examples-entry"
                data-example={example.program}
                aria-current={listed === current ? "true" : undefined}
                onClick={() => onSelect(listed)}
              >
                {number !== undefined && (
                  <span className="examples-number">{number}</span>
                )}
                <span className="examples-entry-text">
                  <span className="examples-entry-title">
                    <span className="examples-entry-name">{example.name}</span>
                    {example.online && (
                      <i
                        className="bi-globe2"
                        role="img"
                        title={t("online")}
                        aria-label={t("online")}
                      />
                    )}
                    {example.inputs !== undefined && (
                      <i
                        className="bi-files"
                        role="img"
                        title={t("inputFiles", {
                          count: example.inputs.length,
                        })}
                        aria-label={t("inputFiles", {
                          count: example.inputs.length,
                        })}
                      />
                    )}
                  </span>
                  {line === undefined ? (
                    <span className="examples-entry-summary">
                      {example.summary}
                    </span>
                  ) : (
                    <code className="examples-entry-line">{line}</code>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
