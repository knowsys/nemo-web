import { useTranslation } from "react-i18next";
import type { TermPart, Value } from "../../../nemoWorker/nemoWASM";

/**
 * Returns the address of an IRI that a browser can open, if it is one
 */
function webAddressOf(iri: string) {
  return /^https?:\/\//.test(iri) ? iri : undefined;
}

/**
 * Returns a date, a dateTime, a time or a duration as its kind and its lexical form, or
 * `undefined` for another value
 */
function temporalOf(value: Value) {
  if (typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  switch (value.kind) {
    case "date":
    case "datetime":
    case "time":
    case "duration":
    case "daytimeduration":
    case "yearmonthduration":
      return { kind: value.kind, lexical: value.lexical };
    default:
      return undefined;
  }
}

export interface TermViewProps {
  /** The value as a JavaScript value */
  value: Value;
  /** The parts of the value in Nemo syntax */
  parts: TermPart[];
  /** The type of the column as the engine infers it, which a date, a time or a duration of that type need not repeat */
  columnType?: string;
}

/**
 * A value of the results, coloured by kind as in the editor: a date, a time or a duration as its
 * lexical form with its type, any other value as it is written in Nemo syntax, with links to the
 * IRIs that are web addresses
 */
export function TermView({ value, parts, columnType }: TermViewProps) {
  const { t } = useTranslation("executionPanel");

  const temporal = temporalOf(value);
  if (temporal !== undefined) {
    return (
      <>
        <span className="term-literal">{temporal.lexical}</span>
        {/* In a column of only this type, the same tag would be on every row */}
        {temporal.kind !== columnType && (
          <span className="term-type">{temporal.kind}</span>
        )}
      </>
    );
  }

  return parts.map(({ kind, text, iri }, index) => {
    if (kind === "punctuation") {
      return text;
    }
    if (kind === "null") {
      return (
        <span key={index} className="term-null" title={t("nullValue")}>
          {text}
        </span>
      );
    }
    const address = iri === undefined ? undefined : webAddressOf(iri);
    return address !== undefined ? (
      <a
        key={index}
        className={"term-" + kind}
        href={address}
        target="_blank"
        rel="noreferrer"
        title={address}
      >
        {text}
      </a>
    ) : (
      <span key={index} className={"term-" + kind}>
        {text}
      </span>
    );
  });
}
