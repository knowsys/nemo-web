import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DiagnosticLabel } from "../../../nemoWorker/nemoWASM";
import { PROGRAM_RESOURCE } from "../../workspace/files/files";
import { chooseFile } from "../../../chooseFile";
import { excerptOf, partsOfMessage } from "./excerpt";
import type { Problem } from "./problems";
import "./ProblemList.css";

/**
 * The code of the error about a `@parameter` without a value, whose hint names a method of the
 * engine's API, which a user of the page cannot call
 */
const PARAMETER_WITHOUT_VALUE = "N2402";

export interface ProblemListProps {
  problems: Problem[];
  /** The resources of the input files now, which the editor can show */
  resources: ReadonlySet<string>;
  /** Shows a position of the program (`resource` undefined) or of an input file in the editor */
  onReveal: (
    resource: string | undefined,
    line: number,
    column: number,
  ) => void;
  /** Adds an input file: a new, empty one, or a local file under the name of the resource */
  onAddFile: (resource: string, file?: File) => void;
  onRunAgain: () => void;
}

/**
 * The errors and warnings of a run, each with the line it points to
 */
export function ProblemList(props: ProblemListProps) {
  return (
    <ul className="problem-list">
      {props.problems.map((problem, index) => (
        <ProblemItem key={index} problem={problem} {...props} />
      ))}
    </ul>
  );
}

/**
 * Text of the engine, with its code between backticks as code
 */
export function MessageText({ text }: { text: string }) {
  return (
    <>
      {partsOfMessage(text).map(({ text, isCode }, index) =>
        isCode ? <code key={index}>{text}</code> : text,
      )}
    </>
  );
}

function ProblemItem({
  problem,
  resources,
  onReveal,
  onAddFile,
  onRunAgain,
}: ProblemListProps & { problem: Problem }) {
  const { t } = useTranslation("executionPanel");
  const isError = problem.severity === "error";
  const { missingFile } = problem;
  const nameOptions = { interpolation: { escapeValue: false } };
  // For a missing file, the page offers to add it in place of the hints, and for a parameter
  // without a value, it says how to give one in the program
  const hints =
    missingFile !== undefined
      ? []
      : problem.code === PARAMETER_WITHOUT_VALUE
        ? [t("problems.giveParameterValue")]
        : problem.hints;

  return (
    <li className={"problem " + (isError ? "is-error" : "is-warning")}>
      <i
        className={
          "problem-icon " +
          (isError ? "bi-x-circle-fill" : "bi-exclamation-triangle-fill")
        }
        role="img"
        aria-label={isError ? t("problems.error") : t("problems.warning")}
      />
      <div className="problem-body">
        <div className="problem-head">
          <span className="problem-message">
            <MessageText
              text={
                missingFile === undefined
                  ? problem.message
                  : t("problems.missingFile", {
                      name: missingFile,
                      ...nameOptions,
                    })
              }
            />
          </span>
          {problem.code !== "" && (
            <span className="problem-code" title={t("problems.code")}>
              {problem.code}
            </span>
          )}
        </div>
        {problem.labels.map((label, index) => (
          <LabelExcerpt
            key={index}
            label={label}
            resources={resources}
            onReveal={onReveal}
          />
        ))}
        {problem.notes.map((note, index) => (
          <p key={index} className="problem-note">
            <i className="bi-info-circle" aria-hidden="true" />
            <span>
              <span className="visually-hidden">{t("problems.note")}: </span>
              <MessageText text={note} />
            </span>
          </p>
        ))}
        {hints.map((hint, index) => (
          <p key={index} className="problem-hint">
            <i className="bi-lightbulb" aria-hidden="true" />
            <span>
              <span className="visually-hidden">{t("problems.hint")}: </span>
              <MessageText text={hint} />
            </span>
          </p>
        ))}
        {missingFile !== undefined && (
          <div className="problem-hint">
            <i className="bi-lightbulb" aria-hidden="true" />
            {resources.has(missingFile) ? (
              <span>
                <MessageText
                  text={t("problems.fileAdded", {
                    name: missingFile,
                    ...nameOptions,
                  })}
                />{" "}
                <button
                  type="button"
                  className="problem-action"
                  onClick={onRunAgain}
                >
                  {t("problems.runAgain")}
                </button>
              </span>
            ) : (
              <span>
                <MessageText
                  text={t("problems.addFile", {
                    name: missingFile,
                    ...nameOptions,
                  })}
                />{" "}
                <button
                  type="button"
                  className="problem-action"
                  onClick={() => onAddFile(missingFile)}
                >
                  <i className="bi-file-earmark-plus" aria-hidden="true" />
                  {t("problems.newFile")}
                </button>{" "}
                <button
                  type="button"
                  className="problem-action"
                  onClick={() =>
                    chooseFile((fileList) => {
                      if (fileList.length > 0) {
                        onAddFile(missingFile, fileList[0]);
                      }
                    })
                  }
                >
                  <i className="bi-folder2-open" aria-hidden="true" />
                  {t("problems.localFile")}
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

function LabelExcerpt({
  label: { message, range },
  resources,
  onReveal,
}: {
  label: DiagnosticLabel;
  resources: ReadonlySet<string>;
  onReveal: ProblemListProps["onReveal"];
}) {
  const { t } = useTranslation("executionPanel");

  if (range === undefined) {
    if (message === "") {
      return null;
    }
    return (
      <div className="problem-excerpt">
        <span className="problem-location">
          <span className="problem-label-message">
            <MessageText text={message} />
          </span>
        </span>
      </div>
    );
  }

  const excerpt = excerptOf(range);
  const isProgram = range.source === PROGRAM_RESOURCE;
  const location = `${isProgram ? t("editor:program") : range.source}:${range.line}:${range.column}`;
  const content = (
    <>
      <span className="problem-location">
        {location}
        {/* A label without a message only marks its range */}
        {message !== "" && (
          <span className="problem-label-message">
            {" · "}
            <MessageText text={message} />
          </span>
        )}
      </span>
      <code className="problem-excerpt-code">
        <span className="problem-line-number" aria-hidden="true">
          {range.line}
        </span>
        {excerpt.isCutAtStart && "…"}
        {excerpt.before}
        <span className="problem-mark">{excerpt.mark}</span>
        {excerpt.after}
        {excerpt.isCutAtEnd && "…"}
      </code>
    </>
  );

  if (!isProgram && !resources.has(range.source)) {
    return <div className="problem-excerpt">{content}</div>;
  }
  return (
    <button
      type="button"
      className="problem-excerpt"
      title={t("problems.reveal")}
      onClick={() =>
        onReveal(isProgram ? undefined : range.source, range.line, range.column)
      }
    >
      {content}
    </button>
  );
}

/**
 * The warnings of a run that went through, folded into one line above its results
 */
export function WarningsStrip(props: ProblemListProps) {
  const { t } = useTranslation("executionPanel");
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  return (
    <div className={"warnings-strip" + (isOpen ? " is-open" : "")}>
      <button
        type="button"
        className="warnings-strip-toggle"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen(!isOpen)}
      >
        <i className="bi-exclamation-triangle-fill" aria-hidden="true" />
        <span>{t("problems.warnings", { count: props.problems.length })}</span>
        <i
          className={
            "warnings-strip-chevron " +
            (isOpen ? "bi-chevron-up" : "bi-chevron-down")
          }
          aria-hidden="true"
        />
      </button>
      <div id={listId} className="warnings-strip-body" hidden={!isOpen}>
        <ProblemList {...props} />
      </div>
    </div>
  );
}
