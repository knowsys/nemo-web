import { ClipboardEvent, useEffect, useState, useContext } from "react";
import { Trans, useTranslation } from "react-i18next";
import "./PredicateResults.css";
import { Button, Form, Pagination, Table } from "react-bootstrap";
import { Icon } from "../../Icon";
import { NemoSessionIdContext } from "../../../nemoSessionIdContext";
import { useNemoWorkerRef } from "../../../NemoWorkerContext/NemoWorkerContext";
import type { NemoRow } from "../../../nemoWorker/NemoRunner";
import type { Diagnostic } from "../../../nemoWorker/nemoWASM";
import { TermView } from "./TermView";
import {
  downloadExport,
  downloadNameOf,
  downloadPredicate,
} from "../downloadPredicate";
import { separated } from "../separated";

/**
 * Returns the text of a cell that the user can select, which leaves out the type tags of dates,
 * times and durations
 */
function selectableTextOf(cell: HTMLElement) {
  const clone = cell.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(".term-type").forEach((tag) => tag.remove());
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

/**
 * The rows of one page of a predicate's results
 */
interface PageRows {
  predicate: string;
  rows: NemoRow[];
}

export interface PredicateResultsProps {
  predicate: string;
  numberOfRows: number;
  /** The names of the files that the program's exports of the predicate write */
  exportFiles: string[];
  /** Receives the warnings of a download, such as one about facts that RDF cannot write */
  onWarnings: (warnings: Diagnostic[]) => void;
}

export function PredicateResults({
  predicate,
  numberOfRows,
  exportFiles,
  onWarnings,
}: PredicateResultsProps) {
  const { t } = useTranslation("executionPanel");
  const nemoSessionId = useContext(NemoSessionIdContext);
  const workerRef = useNemoWorkerRef();
  // The page last read, which stays on screen while the next one loads
  const [pageRows, setPageRows] = useState<PageRows | undefined>();
  const [columnTypes, setColumnTypes] = useState<string[] | undefined>();
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(100);
  const numberOfPages =
    numberOfRows <= 0 ? 1 : Math.ceil(numberOfRows / rowsPerPage);
  // Rows of another predicate are not shown while those of this one load
  const rows = pageRows?.predicate === predicate ? pageRows.rows : [];

  useEffect(() => {
    const worker = workerRef?.current;
    if (worker === undefined) {
      return;
    }
    let isCurrent = true;
    setColumnTypes(undefined);
    worker.getArgumentTypes(predicate).then(
      (types) => {
        if (isCurrent) {
          setColumnTypes(types);
        }
      },
      (error) =>
        console.warn("[PredicateResults] Cannot get the argument types", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [predicate, workerRef]);

  useEffect(() => {
    const worker = workerRef?.current;
    if (worker === undefined) {
      return;
    }
    // Rows that arrive after the page, the predicate or the run changed are dropped
    let isCurrent = true;
    worker.getRows(predicate, page * rowsPerPage, rowsPerPage).then(
      (rowsOfPage) => {
        if (isCurrent) {
          setPageRows({ predicate, rows: rowsOfPage });
        }
      },
      (error) =>
        console.warn("[PredicateResults] Cannot read the results", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [predicate, page, rowsPerPage, workerRef]);

  // Only more rows than the fewest a page shows are split into pages
  const isPaged = numberOfRows > ROWS_PER_PAGE_OPTIONS[0];
  // The positions of the rows that the page shows, as `101–200`, or `201` for a single row
  const firstRow = page * rowsPerPage + 1;
  const lastRow = Math.min(firstRow + rowsPerPage - 1, numberOfRows);
  const rowsOfPage =
    firstRow === lastRow
      ? separated(firstRow)
      : `${separated(firstRow)}–${separated(lastRow)}`;

  /** Downloads the file of an export, or without one the facts as CSV */
  const download = async (exportFile?: string) => {
    const worker = workerRef?.current;
    if (worker === undefined) {
      return;
    }
    try {
      const warnings =
        exportFile === undefined
          ? await downloadPredicate(worker, predicate)
          : await downloadExport(worker, exportFile);
      if (warnings.length > 0) {
        onWarnings(warnings);
      }
    } catch (error) {
      console.error("[PredicateResults] Cannot download the results", error);
    }
  };

  if (numberOfRows === 0) {
    return <p className="results-empty">{t("noFacts")}</p>;
  }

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
            {rows.map((row) => (
              <tr key={`row-${row.entryId}`}>
                {row.terms.map((term, index) => (
                  <td key={index} title={term} data-term={term}>
                    <TermView
                      parts={row.parts[index]}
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
        <div className="table-controls">
          <span className="results-count">
            {isPaged ? (
              <Trans
                t={t}
                i18nKey="factRange"
                count={numberOfRows}
                values={{ rows: rowsOfPage, facts: separated(numberOfRows) }}
              />
            ) : (
              <Trans
                t={t}
                i18nKey="factCount"
                count={numberOfRows}
                values={{ facts: separated(numberOfRows) }}
              />
            )}
          </span>
          {isPaged && (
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
          )}
          {isPaged && (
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
          )}
          <div className="results-download">
            {exportFiles.length === 0 ? (
              <Button
                variant="outline-secondary"
                size="sm"
                title={t("download")}
                aria-label={t("download")}
                onClick={() => download()}
              >
                <Icon name="download" me="1" />
                CSV
              </Button>
            ) : (
              exportFiles.map((fileName) => {
                const label = t("downloadExport", {
                  file: fileName,
                  interpolation: { escapeValue: false },
                });
                return (
                  <Button
                    key={fileName}
                    variant="outline-secondary"
                    size="sm"
                    title={label}
                    aria-label={label}
                    onClick={() => download(fileName)}
                  >
                    <Icon name="download" me="1" />
                    {downloadNameOf(fileName)}
                  </Button>
                );
              })
            )}
          </div>
        </div>
      </>
    )
  );
}
