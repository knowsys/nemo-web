import {
  ClipboardEvent,
  useEffect,
  useRef,
  useState,
  useMemo,
  useContext,
} from "react";
import { useTranslation } from "react-i18next";
import "./PredicateResults.css";
import { RowStore } from "./RowStore";
import { Form, Pagination, Table } from "react-bootstrap";
import { Icon } from "../../Icon";
import { NemoSessionIdContext } from "../../../nemoSessionIdContext";
import { useNemoWorkerRef } from "../../../NemoWorkerContext/NemoWorkerContext";
import type { NemoRow } from "../../../nemoWorker/NemoRunner";
import { TermView } from "./TermView";
import type { Prefix } from "./terms";

/**
 * Returns the text of a cell that the user can select, which leaves out the datatypes of literals
 */
function selectableTextOf(cell: HTMLElement) {
  const clone = cell.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".term-datatype").forEach((tag) => tag.remove());
  return clone.textContent?.trim();
}

/**
 * Copies the values of the selected cells in term syntax, whole, as they are shortened for display:
 * the values of a row separated by tabs, the rows by line breaks
 *
 * A selection inside one value is copied as it shows.
 */
function copyTerms(event: ClipboardEvent<HTMLTableElement>) {
  const selection = window.getSelection();
  if (selection === null || selection.isCollapsed) {
    return;
  }
  const range = selection.getRangeAt(0);
  const cells = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>("td[data-term]"),
  ).filter((cell) => range.intersectsNode(cell));
  if (
    cells.length === 0 ||
    (cells.length === 1 &&
      selection.toString().trim() !== selectableTextOf(cells[0]))
  ) {
    return;
  }
  const rows = new Map<Element | null, string[]>();
  for (const cell of cells) {
    const row = rows.get(cell.parentElement) ?? [];
    row.push(cell.dataset.term!);
    rows.set(cell.parentElement, row);
  }
  event.clipboardData.setData(
    "text/plain",
    Array.from(rows.values(), (terms) => terms.join("\t")).join("\n"),
  );
  event.preventDefault();
}

const ROWS_PER_PAGE_OPTIONS = [50, 100, 200, 500];

export interface PredicateResultsProps {
  predicate: string;
  numberOfRows: number;
  /** The prefixes of the program, under which IRIs show */
  prefixes: Prefix[];
}

export function PredicateResults({
  predicate,
  numberOfRows,
  prefixes,
}: PredicateResultsProps) {
  const { t } = useTranslation("executionPanel");
  const nemoSessionId = useContext(NemoSessionIdContext);
  const workerRef = useNemoWorkerRef();
  const rowStoreRef = useRef<RowStore | undefined>(undefined);
  const [rows, setRows] = useState<NemoRow[]>([]);
  const [columnTypes, setColumnTypes] = useState<string[] | undefined>();
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(100);
  const numberOfPages =
    numberOfRows <= 0 ? 1 : Math.ceil(numberOfRows / rowsPerPage);

  useEffect(() => {
    const worker = workerRef?.current;
    if (worker === undefined) {
      return;
    }
    let isCurrent = true;
    setColumnTypes(undefined);
    worker.getColumnTypes(predicate).then(
      (types) => {
        if (isCurrent) {
          setColumnTypes(types);
        }
      },
      (error) =>
        console.warn("[PredicateResults] Cannot get the column types", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [predicate, workerRef]);

  useEffect(() => {
    if (!workerRef?.current) {
      return;
    }

    const newRowStore = new RowStore(
      predicate,
      workerRef.current,
      (newRows) => {
        setRows(newRows);
      },
    );
    newRowStore.initialize().then(
      () => {
        if (rowStoreRef.current === newRowStore) {
          newRowStore.loadRowsUntil(1000);
        }
      },
      (error) =>
        console.warn("[PredicateResults] Cannot read the results", error),
    );
    rowStoreRef.current = newRowStore;

    return () => {
      // The worker may be gone already, stopped for the next run
      newRowStore.delete().catch((error) => {
        console.warn(
          "[PredicateResults] Error while cleaning up row store",
          error,
        );
      });
    };
  }, [predicate, workerRef]);

  useEffect(() => {
    // when initial loading is done
    if (rows.length > 0 && rows.length < numberOfRows) {
      // load all rows
      rowStoreRef.current?.loadRowsUntil(numberOfRows);
    }
  }, [rows, numberOfRows]);

  const currentRows = useMemo(
    () => rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [rows, rowsPerPage, page],
  );

  return (
    rows.length > 0 && (
      <>
        <Table
          striped
          bordered
          hover
          className="results-table"
          onCopy={copyTerms}
        >
          <tbody>
            {currentRows.map((row) => (
              <tr key={`row-${row.entryId}`}>
                {row.terms.map((term, index) => (
                  <td key={index} title={term} data-term={term}>
                    <TermView
                      term={term}
                      prefixes={prefixes}
                      columnType={columnTypes?.[index]}
                    />
                  </td>
                ))}
                <td className="results-explain-column">
                  <button
                    type="button"
                    className="results-explain"
                    title={t("explain")}
                    aria-label={t("explain")}
                    onClick={() => {
                      window.open(
                        `./ev/index.html?predicate=${predicate}&query=[${row.entryId}]&nemoId=${nemoSessionId}`,
                      );
                    }}
                  >
                    <Icon name="search" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
        {/* Only for more rows than the fewest a page shows */}
        {numberOfRows > ROWS_PER_PAGE_OPTIONS[0] && (
          <div className="table-controls">
            <Pagination size="sm">
              <Pagination.Item active={page === 0} onClick={() => setPage(0)}>
                {1}
              </Pagination.Item>
              {page > 3 ? (
                <Pagination.Ellipsis />
              ) : (
                page > 2 && (
                  <Pagination.Item
                    active={page === 1}
                    onClick={() => setPage(1)}
                  >
                    {2}
                  </Pagination.Item>
                )
              )}
              {page > 1 && (
                <Pagination.Item onClick={() => setPage(page - 1)}>
                  {page}
                </Pagination.Item>
              )}
              {numberOfPages > 2 && page > 0 && page < numberOfPages - 1 && (
                <Pagination.Item active onClick={() => setPage(page)}>
                  {page + 1}
                </Pagination.Item>
              )}
              {page < numberOfPages - 2 && (
                <Pagination.Item onClick={() => setPage(page + 1)}>
                  {page + 2}
                </Pagination.Item>
              )}
              {page < numberOfPages - 4 ? (
                <Pagination.Ellipsis />
              ) : (
                page < numberOfPages - 3 && (
                  <Pagination.Item
                    active={page === numberOfPages - 2}
                    onClick={() => setPage(numberOfPages - 2)}
                  >
                    {numberOfPages - 1}
                  </Pagination.Item>
                )
              )}
              {numberOfPages > 1 && (
                <Pagination.Item
                  active={page === numberOfPages - 1}
                  onClick={() => setPage(numberOfPages - 1)}
                >
                  {numberOfPages}
                </Pagination.Item>
              )}
            </Pagination>
            <div className="table-controls-rows">
              <Form.Label htmlFor="rowsPerPageSelect">
                Rows per page:
              </Form.Label>
              <Form.Select
                id="rowsPerPageSelect"
                size="sm"
                value={rowsPerPage}
                onChange={(ev) => {
                  const newRowsPerPage = parseInt(ev.target.value, 10);
                  setPage(Math.floor((page * rowsPerPage) / newRowsPerPage));
                  setRowsPerPage(newRowsPerPage);
                }}
              >
                {ROWS_PER_PAGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </Form.Select>
            </div>
          </div>
        )}
      </>
    )
  );
}
