import { Trans, useTranslation } from "react-i18next";

export interface RunSummaryProps {
  /** The number of facts that the run derived */
  derivedFacts: number;
  /** Milliseconds from creating the engine to the end of reasoning */
  duration: number;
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
 * and formatted as `nmo` writes it
 */
export function RunSummary(props: RunSummaryProps) {
  const { t } = useTranslation("executionPanel");
  const { derivedFacts, duration } = props;

  return (
    <span className="execution-panel-summary">
      <Trans
        t={t}
        i18nKey="summary"
        count={derivedFacts}
        values={{
          duration: readable(duration),
          facts: separated(derivedFacts),
        }}
      />
    </span>
  );
}
