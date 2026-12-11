import { downloadBlob } from "../../downloadBlob";
import { NemoWorker } from "../../nemoWorker/NemoWorker";
import type { ExportFormat } from "../../nemoWorker/nemoWASM";
import { DOWNLOAD_FORMATS } from "./downloadFormats";

/**
 * Downloads the facts of a predicate as a file in a format, and returns the warnings of the engine
 * about them, such as one about facts that the format cannot write
 */
export async function downloadPredicate(
  nemoWorker: NemoWorker,
  predicate: string,
  format: ExportFormat,
) {
  const { extension, mediaType } = DOWNLOAD_FORMATS[format];
  const suggestedFileName = `results-${predicate.replace(
    /[^a-z0-9\-_]+/gi,
    "",
  )}.${extension}`;

  const { bytes, warnings } = await nemoWorker.exportPredicate(
    predicate,
    format,
  );
  downloadBlob(suggestedFileName, new Blob([bytes], { type: mediaType }));
  return warnings;
}
