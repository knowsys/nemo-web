import { nemoVersion, NemoEngine, setPanicHook } from "./nemoWASM";
import type { Diagnostic, Row, SourceLocation } from "./nemoWASM";
import { Timer } from "../Timer";
import {
  TableEntriesForTreeNodesQuery,
  TableEntriesForTreeNodesQueryToJSON,
  TableEntriesForTreeNodesResponseInner,
  TableEntriesForTreeNodesResponseInnerFromJSON,
  TreeForTableQuery,
  TreeForTableQueryToJSON,
  TreeForTableResponse,
  TreeForTableResponseFromJSON,
} from "./models";
import { PROGRAM_RESOURCE } from "../components/workspace/files/files";

setPanicHook();

/**
 * A row of a predicate's results, with its values in the two forms that the results read
 */
export type NemoRow = Row<"terms" | "parts">;

export type FactCounts = Awaited<ReturnType<NemoRunner["getCounts"]>>;

/**
 * Returns the bytes that `write` gives, with the reports that the engine adds meanwhile, such as
 * a warning about facts that an RDF export cannot write
 */
function withReports(engine: NemoEngine, write: () => Uint8Array) {
  // The engine only adds reports, so those of the call follow the ones it had before
  const reportCount = engine.reports().length;
  // The bytes are copied out of the module's memory into a fresh buffer
  const bytes = write() as Uint8Array<ArrayBuffer>;
  return { bytes, warnings: engine.reports().slice(reportCount) };
}

/**
 * Allows for interaction with the Nemo WASM API
 *
 * Everything that interacts with a {@link NemoEngine} should be added here as new asynchronous functions.
 *
 * All code in this class should be executable inside or outside of web worker environments.
 * This allows to use the Nemo API with or without a web worker, depending on the web browser support.
 * Detecting this is handled by NemoWorker.
 *
 * Because interaction with a web worker is always asynchronous, all functions in the NemoRunner class must only return promises (e.g. by being async functions).
 * Otherwise the interface would break between the web worker and non web worker environments.
 */
export class NemoRunner {
  /** The engine, which is kept from one run to the next */
  private engine?: NemoEngine;
  /** The resources of the input files that the engine has */
  private resources = new Set<string>();

  /**
   * Gives the program and the input files to the engine, which keeps the facts that the
   * program shares with the one it had: the next `start` computes only what changed
   */
  public async setProgram(
    programText: string,
    resourceBlobs: { [resource: string]: Blob },
  ) {
    console.info("[NemoRunner] Loading program");

    const timer = new Timer("parse");

    if (this.engine === undefined) {
      this.engine = new NemoEngine();
      // A trace shows the imported facts it uses with all their arguments
      this.engine.keepImportColumns();
    }
    const engine = this.engine;

    // The engine reads an input file by its name: an import as its resource, and a `@use` as
    // the file of its module
    const given = new Set<string>();
    for (const [resource, blob] of Object.entries(resourceBlobs)) {
      engine.registerResource(
        resource,
        new Uint8Array(await blob.arrayBuffer()),
      );
      this.resources.add(resource);
      given.add(resource);
    }
    for (const resource of this.resources) {
      if (!given.has(resource)) {
        engine.unregisterResource(resource);
        this.resources.delete(resource);
      }
    }
    // Reads no data: `start` reads the imports
    engine.setProgramText(programText, PROGRAM_RESOURCE);

    const outputPredicates = engine.outputs();
    // A file name belongs to the predicate of its last export, which is the one the engine writes
    const predicateOfFile = new Map<string, string>();
    for (const { predicate, fileName } of engine.exportSpecs()) {
      predicateOfFile.set(fileName, predicate);
    }
    return {
      outputPredicates,
      /**
       * The title of each output predicate, by its full name: the name as the program writes
       * it, under its `@prefix` and `@base` declarations
       */
      outputTitles: Object.fromEntries(
        outputPredicates.map((predicate) => [
          predicate,
          engine
            .termParts({ kind: "iri", value: predicate })
            .map(({ text }) => text)
            .join(""),
        ]),
      ),
      /** The files that the program's exports write, each with the predicate it holds */
      exportFiles: Array.from(predicateOfFile, ([fileName, predicate]) => ({
        fileName,
        predicate,
      })),
      parsingDuration: timer.getDuration(),
    };
  }

  public async start() {
    console.info("[NemoRunner] Reasoning");

    const reasoningTimer = new Timer("reason");
    // Reads the imports, and fetches remote ones with the worker's `fetch`
    await this.engine!.reasonAsync();

    return {
      reasoningDuration: reasoningTimer.getDuration(),
    };
  }

  public async getCounts() {
    const engine = this.engine!;
    return {
      inputFacts: engine.inputFactCount,
      derivedFacts: engine.derivedFactCount,
      outputPredicates: Object.fromEntries(
        engine
          .outputs()
          .map((predicate) => [predicate, engine.rowCount(predicate)]),
      ) as { [predicate: string]: number },
    };
  }

  /**
   * Returns the warnings (and other reports) the engine collected so far
   */
  public async getWarnings(): Promise<Diagnostic[]> {
    return this.engine?.reports() ?? [];
  }

  /**
   * Returns `count` rows of a predicate from its row at position `start` on, or all that are
   * left if they are fewer
   */
  public async getRows(
    predicate: string,
    start: number,
    count: number,
  ): Promise<NemoRow[]> {
    const engine = this.engine!;
    const cursor = engine.cursor(predicate);
    try {
      cursor.skip(start);
      return engine.readRows(cursor, count, ["terms", "parts"]);
    } finally {
      cursor.free();
    }
  }

  /**
   * Returns a predicate's facts as CSV bytes, with the reports that the engine adds while writing
   * them
   */
  public async exportPredicate(predicate: string) {
    const engine = this.engine!;
    return withReports(engine, () => engine.exportPredicate(predicate));
  }

  /**
   * Returns the content of the file that an export of the program writes, with the reports that
   * the engine adds while writing it
   */
  public async exportFile(fileName: string) {
    const engine = this.engine!;
    return withReports(engine, () => engine.exportFile(fileName));
  }

  public async getNemoVersion() {
    return nemoVersion();
  }

  public async getOutputPredicates() {
    return this.engine!.outputs();
  }

  /**
   * Returns the types of the arguments of a predicate as the engine infers them,
   * such as `int` or `iri | string`, or `undefined` for a predicate it does not know
   */
  public async getArgumentTypes(predicate: string) {
    return this.engine!.argumentTypes(predicate);
  }

  /**
   * Returns where a rule is written: the resource of its file, which is
   * {@link PROGRAM_RESOURCE} for the program, and its line, or `undefined` if it is not known
   */
  public async getRuleLocation(
    ruleId: number,
  ): Promise<Pick<SourceLocation, "file" | "line"> | undefined> {
    const source = this.engine!.writtenRule(ruleId)?.source;
    return source === undefined
      ? undefined
      : { file: source.file, line: source.line };
  }

  public async traceTreeForTable(
    tree_for_table_query: TreeForTableQuery,
  ): Promise<TreeForTableResponse> {
    return TreeForTableResponseFromJSON(
      this.engine!.treeForTable(TreeForTableQueryToJSON(tree_for_table_query)),
    );
  }

  public async traceTableEntriesForTreeNodes(
    table_entries_for_tree_nodes: TableEntriesForTreeNodesQuery,
  ): Promise<TableEntriesForTreeNodesResponseInner[]> {
    const response = this.engine!.tableEntriesForTreeNodes(
      TableEntriesForTreeNodesQueryToJSON(table_entries_for_tree_nodes),
    ) as any[];
    return response.map(TableEntriesForTreeNodesResponseInnerFromJSON);
  }

  /*
   * This additionally gets handled by `NemoWorker` to terminate the web worker
   */
  public async stop() {
    console.info("[NemoRunner] Stopping runner");
  }
}
