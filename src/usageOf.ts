import { moduleNameOf } from "./moduleNameOf";

/**
 * Returns the directive that reads an input file, as a hint on how to use it
 */
export function usageOf(resource: string) {
  const moduleName = moduleNameOf(resource);
  if (moduleName !== undefined) {
    return `@use ${moduleName} .`;
  }
  const extension = resource.split(".").pop()?.toLowerCase();
  const format =
    extension === "tsv" || extension === "json" || extension === "parquet"
      ? extension
      : ["nt", "nq", "ttl", "trig", "rdf", "owl"].includes(extension ?? "")
        ? "rdf"
        : "csv";
  return `@import myPredicate from ${format} { resource = "${resource}" } .`;
}
