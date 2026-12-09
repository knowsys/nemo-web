import { isModuleFile } from "../../isModuleFile";

/**
 * Returns the name of the Bootstrap icon for a file, by the kind its name suggests
 */
export function fileIconOf(resource: string) {
  if (isModuleFile(resource)) {
    return "file-earmark-code";
  }
  const extension = resource.split(".").pop()?.toLowerCase() ?? "";
  if (["csv", "tsv"].includes(extension)) {
    return "file-earmark-spreadsheet";
  }
  if (["parquet", "gz", "bz2", "xz", "zst", "zip"].includes(extension)) {
    return "file-earmark-binary";
  }
  return "file-earmark-text";
}
