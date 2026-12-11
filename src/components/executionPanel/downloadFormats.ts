import type { ExportFormat } from "../../nemoWorker/nemoWASM";

/**
 * A format in which the results panel downloads the facts of a predicate
 */
export interface DownloadFormat<F extends ExportFormat = ExportFormat> {
  format: F;
  /** The name of the format in the menu, a proper name that is not translated */
  label: string;
  /** The extension of the file name, without its dot */
  extension: string;
  mediaType: string;
  /** The formats of a group stand together in the menu, between dividers */
  group: "dsv" | "json" | "rdf";
  /**
   * The number of columns that an RDF format needs: three for triples, four for quads, whose
   * first column is the graph
   */
  columns?: number;
}

/**
 * Every format that the engine writes, by its name, in the order of the menu. The type demands an
 * entry for each format.
 */
export const DOWNLOAD_FORMATS: { [F in ExportFormat]: DownloadFormat<F> } = {
  csv: {
    format: "csv",
    label: "CSV",
    extension: "csv",
    mediaType: "text/csv",
    group: "dsv",
  },
  tsv: {
    format: "tsv",
    label: "TSV",
    extension: "tsv",
    mediaType: "text/tab-separated-values",
    group: "dsv",
  },
  json: {
    format: "json",
    label: "JSON",
    extension: "json",
    mediaType: "application/json",
    group: "json",
  },
  jsonl: {
    format: "jsonl",
    label: "JSON Lines",
    extension: "jsonl",
    mediaType: "application/jsonl",
    group: "json",
  },
  ntriples: {
    format: "ntriples",
    label: "N-Triples",
    extension: "nt",
    mediaType: "application/n-triples",
    group: "rdf",
    columns: 3,
  },
  turtle: {
    format: "turtle",
    label: "Turtle",
    extension: "ttl",
    mediaType: "text/turtle",
    group: "rdf",
    columns: 3,
  },
  rdfxml: {
    format: "rdfxml",
    label: "RDF/XML",
    extension: "rdf",
    mediaType: "application/rdf+xml",
    group: "rdf",
    columns: 3,
  },
  nquads: {
    format: "nquads",
    label: "N-Quads",
    extension: "nq",
    mediaType: "application/n-quads",
    group: "rdf",
    columns: 4,
  },
  trig: {
    format: "trig",
    label: "TriG",
    extension: "trig",
    mediaType: "application/trig",
    group: "rdf",
    columns: 4,
  },
};

/** The download formats in the order of the menu */
export const DOWNLOAD_MENU: DownloadFormat[] = Object.values(DOWNLOAD_FORMATS);

export function isExportFormat(value: unknown): value is ExportFormat {
  return DOWNLOAD_MENU.some(({ format }) => format === value);
}

/**
 * Returns whether a format can write rows of `columns` values: an RDF format writes only rows of
 * its number of columns, the others write any
 */
export function canWriteColumns(format: ExportFormat, columns: number) {
  const needed = DOWNLOAD_FORMATS[format].columns;
  return needed === undefined || needed === columns;
}
