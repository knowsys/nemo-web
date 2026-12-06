import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Button, Tabs, Tab, Spinner, Badge } from "react-bootstrap";
import { useAppSelector } from "../../store";
import { selectProgramText } from "../../store/programInfo/selectors/selectProgramText";
import { Icon } from "../Icon";
import { TextTooltip } from "../TextTooltip";
import {
  createNemoWorker,
  NemoProgramInfo,
  NemoWorker,
} from "../../nemoWorker/NemoWorker";
import { PredicateResults } from "./results/PredicateResults";
import { Prefix, prefixesOf } from "./results/terms";
import type { FactCounts } from "../../nemoWorker/NemoRunner";
import "./ExecutionPanel.css";
import { downloadPredicate } from "./downloadPredicate";
import {
  NevBroadcastChannelHandler,
  useNevBroadcastChannelListener,
} from "../../NevBroadcastChannel";
import {
  TableEntriesForTreeNodesQuery,
  TableEntriesForTreeNodesResponseInner,
  TreeForTableQuery,
  TreeForTableResponse,
} from "../../nemoWorker/models";
import { useNemoWorkerRef } from "../../NemoWorkerContext/NemoWorkerContext";
import { useInputFiles } from "../../InputFilesContext/InputFilesContext";
import { PanelLayout } from "../workspace/PanelLayout";
import { diagnosticsOf, Diagnostic } from "../../nemoWorker/diagnostics";
import { Problem, problemsOf, sourceTextsOf } from "./problems/problems";
import {
  ProblemList,
  ProblemListProps,
  WarningsStrip,
} from "./problems/ProblemList";

/** Whether the keyboard has a Command key, for Apple devices */
const IS_APPLE = /Mac|iPhone|iPad/.test(navigator.userAgent);

/** The shortcut that runs the program, as the keyboard labels it */
const RUN_SHORTCUT = IS_APPLE ? "⌘↩" : "Ctrl+Enter";

export interface ExecutionPanelProps {
  layout: PanelLayout;
  onLayoutChange: (layout: PanelLayout) => void;
  /** Shows a position of the program (`resource` undefined) or of an input file in the editor */
  onReveal: ProblemListProps["onReveal"];
  /** Adds an input file: a new, empty one, or a local file under the name of the resource */
  onAddFile: ProblemListProps["onAddFile"];
}

export function ExecutionPanel({
  layout,
  onLayoutChange,
  onReveal,
  onAddFile,
}: ExecutionPanelProps) {
  const { t } = useTranslation("executionPanel");
  const { inputs } = useInputFiles();
  const [activeKey, setActiveKey] = useState<string | undefined>(undefined);
  const [programInfo, setProgramInfo] = useState<NemoProgramInfo | undefined>(
    undefined,
  );
  // The errors and warnings of the last run, and whether it failed
  const [problems, setProblems] = useState<Problem[]>([]);
  const [hasFailed, setHasFailed] = useState(false);
  // The texts that the problems point into, as the run read them
  const [sourceTexts, setSourceTexts] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  const [reasoningDuration, setReasoningDuration] = useState<number>(0);
  const [factCounts, setFactCounts] = useState<FactCounts | undefined>(
    undefined,
  );
  const [isProgramRunning, setIsProgramRunning] = useState(false);
  const [isWorkerActive, setIsWorkerActive] = useState(false);
  // Those of the program as it ran, so that editing it does not change the results
  const [prefixes, setPrefixes] = useState<Prefix[]>([]);

  const programText = useAppSelector(selectProgramText);

  const workerRef = useNemoWorkerRef();
  // Counts the runs, so that a run that was stopped or followed by another one stays quiet
  const runCountRef = useRef(0);

  const stopProgram = () => {
    runCountRef.current++;
    if (workerRef?.current) {
      // Terminate web worker
      workerRef.current.stop();
      workerRef.current = undefined;
    }
    setProgramInfo(undefined);
    setProblems([]);
    setHasFailed(false);
    setReasoningDuration(0);
    setFactCounts(undefined);
    setIsProgramRunning(false);
  };

  const runProgram = async () => {
    stopProgram();
    const run = runCountRef.current;
    const isCurrentRun = () => runCountRef.current === run;
    const runInputs = inputs;

    setIsProgramRunning(true);
    setPrefixes(prefixesOf(programText));
    // The results show in the panel
    if (layout === "collapsed") {
      onLayoutChange("normal");
    }

    let worker: NemoWorker | undefined = undefined;
    let failure: { error: unknown } | undefined = undefined;
    try {
      worker = await createNemoWorker(setIsWorkerActive);
      workerRef!.current = worker;
      console.debug("[ExecutionPanel] Created Nemo worker", worker);

      const programInfo = await worker.setupNemoEngine(
        programText,
        Object.fromEntries(
          inputs
            .map((input) => [input.resource, input.file])
            .filter((input) => input[1] !== undefined),
        ),
      );
      programInfo.outputPredicates = await worker.getOutputPredicates();
      setProgramInfo(programInfo);
      setActiveKey(
        programInfo.outputPredicates[0]
          ? `predicate-${programInfo.outputPredicates[0]}`
          : undefined,
      );

      const info = await worker.start();
      setReasoningDuration(info.reasoningDuration);

      setFactCounts(await worker.getCounts());
    } catch (error) {
      if (!isCurrentRun()) {
        return;
      }
      console.warn(
        "[ExecutionPanel] Error while parsing/running program",
        error,
      );
      failure = { error };
    }

    // Warnings arise while loading and reasoning, also on runs that fail
    let warnings: Diagnostic[] = [];
    try {
      if (worker !== undefined && isCurrentRun()) {
        warnings = await worker.getWarnings();
      }
    } catch (error) {
      console.warn("[ExecutionPanel] Error while fetching warnings", error);
    }

    const problems = problemsOf([
      ...(failure === undefined ? [] : diagnosticsOf(failure.error)),
      ...warnings,
    ]);
    const texts = await sourceTextsOf(problems, programText, runInputs);
    if (!isCurrentRun()) {
      return;
    }
    setSourceTexts(texts);
    setProblems(problems);
    setHasFailed(failure !== undefined);
    setIsProgramRunning(false);
  };

  // Ctrl+Enter (⌘↩) runs the program from anywhere, also from the editor, which would otherwise
  // insert a line; it runs a running program anew
  const runProgramRef = useRef(runProgram);
  runProgramRef.current = runProgram;
  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.key !== "Enter" ||
        !(IS_APPLE ? event.metaKey : event.ctrlKey) ||
        event.shiftKey ||
        event.altKey ||
        // Not behind a dialog, such as that of the examples
        document.body.classList.contains("modal-open")
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      runProgramRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  // add treeForTable listener
  const treeForTableHandler: NevBroadcastChannelHandler<
    TreeForTableQuery,
    TreeForTableResponse
  > = useCallback(
    async (payload) => {
      if (!workerRef?.current) {
        throw "Cannot process message. Reasoning was not performed.";
      }
      return await workerRef.current.traceTreeForTable(payload);
    },
    [workerRef],
  );
  useNevBroadcastChannelListener<TreeForTableQuery, TreeForTableResponse>(
    "treeForTable",
    treeForTableHandler,
  );

  // add tableEntriesForTreeNodes listener
  const tableEntriesForTreeNodesHandler: NevBroadcastChannelHandler<
    TableEntriesForTreeNodesQuery,
    TableEntriesForTreeNodesResponseInner[]
  > = useCallback(
    async (payload) => {
      if (!workerRef?.current) {
        throw "Cannot process message. Reasoning was not performed.";
      }
      return await workerRef.current.traceTableEntriesForTreeNodes(payload);
    },
    [workerRef],
  );
  useNevBroadcastChannelListener<
    TableEntriesForTreeNodesQuery,
    TableEntriesForTreeNodesResponseInner[]
  >("tableEntriesForTreeNodes", tableEntriesForTreeNodesHandler);

  const problemListProps: ProblemListProps = {
    problems,
    texts: sourceTexts,
    resources: new Set(inputs.map(({ resource }) => resource)),
    onReveal,
    onAddFile,
    onRunAgain: () => runProgramRef.current(),
  };

  return (
    <>
      <Card className="execution-panel">
        <Card.Header className="execution-panel-header">
          {isProgramRunning ? (
            <Button
              size="sm"
              variant="outline-danger"
              onClick={stopProgram}
              title={t("stop")}
              aria-label={t("stop")}
            >
              <Icon name="stop-fill" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={runProgram}
              title={t("run", { shortcut: RUN_SHORTCUT })}
              aria-label={t("run", { shortcut: RUN_SHORTCUT })}
              aria-keyshortcuts={IS_APPLE ? "Meta+Enter" : "Control+Enter"}
            >
              <Icon name="play-fill" />
            </Button>
          )}
          {isWorkerActive ? (
            <TextTooltip
              text="Web worker is currently active"
              tooltipID="execution-panel-worker-active-tooltip"
            >
              <span>
                <Spinner size="sm" variant="secondary" animation="grow" />
              </span>
            </TextTooltip>
          ) : undefined}
          <div className="execution-panel-header-end">
            {programInfo && (
              <Badge bg="secondary">
                {!factCounts ? "-" : factCounts.loadedFacts} facts loaded and{" "}
                {!factCounts ? "-" : factCounts.derivedFacts} facts inferred in{" "}
                {Math.ceil(
                  (programInfo.parsingDuration + reasoningDuration) / 100,
                ) / 10}{" "}
                seconds
              </Badge>
            )}
            <Button
              variant="link"
              size="sm"
              className="execution-panel-layout-button"
              title={
                layout === "maximized" ? t("restorePanel") : t("maximizePanel")
              }
              aria-label={
                layout === "maximized" ? t("restorePanel") : t("maximizePanel")
              }
              onClick={() =>
                onLayoutChange(layout === "maximized" ? "normal" : "maximized")
              }
            >
              <Icon
                name={
                  layout === "maximized"
                    ? "arrows-angle-contract"
                    : "arrows-angle-expand"
                }
              />
            </Button>
            <Button
              variant="link"
              size="sm"
              className="execution-panel-layout-button"
              title={layout === "collapsed" ? t("showPanel") : t("hidePanel")}
              aria-label={
                layout === "collapsed" ? t("showPanel") : t("hidePanel")
              }
              aria-expanded={layout !== "collapsed"}
              onClick={() =>
                onLayoutChange(layout === "collapsed" ? "normal" : "collapsed")
              }
            >
              <Icon
                name={layout === "collapsed" ? "chevron-up" : "chevron-down"}
              />
            </Button>
          </div>
        </Card.Header>
        <Card.Body
          className="execution-panel-card-body"
          hidden={layout === "collapsed"}
        >
          {!isProgramRunning &&
            programInfo === undefined &&
            problems.length === 0 && (
              <p className="text-muted mb-0">{t("noResults")}</p>
            )}

          {/* The problems of a run that failed show as they are, the warnings of one that went
              through fold into a strip above the results */}
          {problems.length > 0 &&
            (hasFailed ? (
              <div className="execution-panel-problems">
                <ProblemList {...problemListProps} />
              </div>
            ) : (
              <WarningsStrip {...problemListProps} />
            ))}

          {programInfo === undefined ? (
            <></>
          ) : (
            <>
              <Tabs
                activeKey={activeKey}
                onSelect={async (newActiveKey) => {
                  if (newActiveKey === null) {
                    return;
                  }
                  setActiveKey(newActiveKey);
                }}
              >
                {Array.from(programInfo.outputPredicates).map((predicate) => {
                  const tabTitle = (
                    <>
                      {predicate}
                      {factCounts &&
                        predicate in factCounts.outputPredicates && (
                          <>
                            {" "}
                            <Badge bg="secondary">
                              {factCounts.outputPredicates[predicate]}
                            </Badge>
                          </>
                        )}{" "}
                      <a
                        href="#"
                        title="Download Table as CSV"
                        className="fst-italic text-decoration-none"
                        onClick={async () => {
                          if (!workerRef?.current) {
                            return;
                          }
                          try {
                            await downloadPredicate(
                              workerRef.current,
                              predicate,
                            );
                          } catch (error: any) {
                            console.error(
                              "Error while downloading file",
                              error,
                            );
                          }
                        }}
                      >
                        <Icon name="file-earmark-arrow-down" />
                      </a>
                    </>
                  );

                  return (
                    <Tab
                      key={predicate}
                      eventKey={"predicate-" + predicate}
                      title={tabTitle}
                      disabled={factCounts === undefined}
                    >
                      {activeKey !== "predicate-" + predicate ? (
                        <></>
                      ) : (
                        <>
                          {factCounts !== undefined &&
                          predicate in factCounts.outputPredicates ? (
                            <PredicateResults
                              predicate={predicate}
                              numberOfRows={
                                factCounts.outputPredicates[predicate]
                              }
                              prefixes={prefixes}
                            />
                          ) : undefined}
                        </>
                      )}
                    </Tab>
                  );
                })}
              </Tabs>
            </>
          )}
        </Card.Body>
      </Card>
    </>
  );
}
