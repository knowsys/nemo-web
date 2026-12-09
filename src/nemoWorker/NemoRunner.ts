import { nemoVersion, NemoCursor, NemoEngine, setPanicHook } from "./nemoWASM";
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
 * A row of a predicate's results, with its values in the three forms that the results read
 */
export type NemoRow = Row<"values" | "terms" | "parts">;

export type FactCounts = Awaited<ReturnType<NemoRunner["getCounts"]>>;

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
  private engine?: NemoEngine;
  private nextCursorID = 1;
  private cursors: { [id: number]: NemoCursor } = {};

  public async setupNemoEngine(
    programText: string,
    resourceBlobs: { [resource: string]: Blob },
  ) {
    console.info("[NemoRunner] Loading program");

    const timer = new Timer("parse");

    const engine = new NemoEngine();
    // A trace shows the imported facts it uses with all their arguments
    engine.keepImportColumns();
    // The engine reads an input file by its name: an import as its resource, and a `@use` as
    // the file of its module
    for (const [resource, blob] of Object.entries(resourceBlobs)) {
      engine.setResource(resource, new Uint8Array(await blob.arrayBuffer()));
    }
    // Reads no data: `start` reads the imports
    engine.setProgramText(programText, PROGRAM_RESOURCE);
    this.engine = engine;

    const outputPredicates = engine.outputs();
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

  public async initializeResultsIterable(predicate: string): Promise<number> {
    const id = this.nextCursorID;
    this.nextCursorID++;

    this.cursors[id] = this.engine!.cursor(predicate);

    return id;
  }

  public async loadNextRowsOfResultsIterable(
    id: number,
    maxCount: number,
  ): Promise<NemoRow[]> {
    if (!(id in this.cursors)) {
      throw new Error();
    }
    return this.engine!.readChunk(this.cursors[id], maxCount, [
      "values",
      "terms",
      "parts",
    ]);
  }

  public async deleteResultsIterable(id: number) {
    if (!(id in this.cursors)) {
      throw new Error();
    }
    this.cursors[id].free();
    delete this.cursors[id];
  }

  /**
   * Returns a predicate's facts as CSV bytes
   */
  public async exportPredicate(
    predicate: string,
  ): Promise<Uint8Array<ArrayBuffer>> {
    // The bytes are copied out of the module's memory into a fresh buffer
    return this.engine!.exportPredicate(predicate) as Uint8Array<ArrayBuffer>;
  }

  public async getNemoVersion() {
    return nemoVersion();
  }

  public async getOutputPredicates() {
    return this.engine!.outputs();
  }

  /**
   * Returns the types of the columns of a predicate as the engine infers them,
   * such as `int` or `iri | string`, or `undefined` for a predicate it does not know
   */
  public async getColumnTypes(predicate: string) {
    return this.engine!.columnTypes(predicate);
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
