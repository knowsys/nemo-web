import { Trans, useTranslation } from "react-i18next";
import { TextTooltip } from "../TextTooltip";
import type { FactCounts } from "../../nemoWorker/NemoRunner";

export interface RunSummaryProps {
  counts: FactCounts;
  /** Milliseconds from creating the engine to the program loaded in it */
  programDuration: number;
  /** Milliseconds spent reading the imports and reasoning */
  reasoningDuration: number;
}

/**
 * Returns a count with a comma between groups of three digits, as in `126,752`
 */
function separated(count: number) {
  return count.toLocaleString("en-US");
}

/**
 * Returns a duration in milliseconds as text in a unit that suits its size, as `412 ms` or
 * `1.24 s`, with fewer decimals the larger it is
 */
function readable(milliseconds: number) {
  const seconds = milliseconds / 1000;
  if (seconds < 0.01) {
    return `${milliseconds.toFixed(1)} ms`;
  }
  if (seconds < 1) {
    return `${milliseconds.toFixed(0)} ms`;
  }
  if (seconds < 10) {
    return `${seconds.toFixed(2)} s`;
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)} s`;
  }
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)} min ${whole % 60} s`;
}

/**
 * The sentence after a run that says how long it took and how many facts it derived, worded
 * and formatted as `nmo` writes it; its tooltip gives the input facts and the two parts of the
 * time
 */
export function RunSummary(props: RunSummaryProps) {
  const { t } = useTranslation("executionPanel");
  const { counts, programDuration, reasoningDuration } = props;

  return (
    <TextTooltip
      tooltipID="execution-panel-summary-tooltip"
      text={t("summaryDetails", {
        count: counts.inputFacts,
        facts: separated(counts.inputFacts),
        program: readable(programDuration),
        reasoning: readable(reasoningDuration),
      })}
    >
      <span className="execution-panel-summary">
        <Trans
          t={t}
          i18nKey="summary"
          count={counts.derivedFacts}
          values={{
            duration: readable(programDuration + reasoningDuration),
            facts: separated(counts.derivedFacts),
          }}
        />
      </span>
    </TextTooltip>
  );
}
