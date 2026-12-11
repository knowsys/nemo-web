import { downloadBlob } from "../../downloadBlob";
import { NemoWorker } from "../../nemoWorker/NemoWorker";

/**
 * Downloads a predicate's facts as a CSV file, and returns the warnings that the engine reported
 * while writing them
 */
export async function downloadPredicate(
  nemoWorker: NemoWorker,
  predicate: string,
) {
  // The name that the engine gives the CSV file of an export without a resource
  const fileName = `${predicate.replace(/[^\p{Alphabetic}\p{N}.\-_]/gu, "_")}.csv`;

  const { bytes, warnings } = await nemoWorker.exportPredicate(predicate);
  downloadBlob(fileName, new Blob([bytes], { type: "text/csv" }));
  return warnings;
}

/**
 * Returns the name under which the page downloads the file of an export: the last part of its
 * path, or if the path ends with a separator, the path with `_` for each separator
 */
export function downloadNameOf(fileName: string) {
  return fileName.split(/[/\\]/).pop() || fileName.replace(/[/\\]/g, "_");
}

/**
 * Downloads the file that an export of the program writes, and returns the warnings that the
 * engine reported while writing it, such as one about facts that RDF cannot write
 */
export async function downloadExport(nemoWorker: NemoWorker, fileName: string) {
  const { bytes, warnings } = await nemoWorker.exportFile(fileName);
  // A binary type, as the export may compress the file
  downloadBlob(
    downloadNameOf(fileName),
    new Blob([bytes], { type: "application/octet-stream" }),
  );
  return warnings;
}
