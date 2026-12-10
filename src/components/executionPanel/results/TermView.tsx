import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { TermPart, ValueType } from "../../../nemoWorker/nemoWASM";

/**
 * Returns the address of an IRI that a browser can open, if it is one
 */
function webAddressOf(iri: string) {
  return /^https?:\/\//.test(iri) ? iri : undefined;
}

/**
 * The class that colours the content of a value of each type, as in the editor
 *
 * A tuple and a map have a label and punctuation, and no content of their own.
 */
const CONTENT_CLASS: Record<ValueType, string | undefined> = {
  iri: "term-iri",
  string: "term-string",
  langstring: "term-string",
  bool: "term-boolean",
  int: "term-number",
  decimal: "term-number",
  float: "term-number",
  double: "term-number",
  datetime: "term-literal",
  date: "term-literal",
  time: "term-literal",
  duration: "term-literal",
  daytimeduration: "term-literal",
  yearmonthduration: "term-literal",
  null: "term-null",
  "other literal": "term-lexical",
  tuple: undefined,
  map: undefined,
};

export interface TermViewProps {
  /** The parts of the value in Nemo syntax */
  parts: TermPart[];
  /** The type of the column as the engine infers it, which a date, a time or a duration of that type need not repeat */
  columnType?: string;
}

/**
 * A value of the results, coloured by type as in the editor: a date, a time or a duration as its
 * lexical form with its type, any other value as it is written in Nemo syntax, with links to the
 * IRIs that are web addresses
 */
export function TermView({ parts, columnType }: TermViewProps) {
  const { t } = useTranslation("executionPanel");

  return parts.map(({ role, type, text, iri }, index) => {
    if (CONTENT_CLASS[type] === "term-literal") {
      // The quotes and the datatype of a date, a time or a duration are left out
      if (role !== "content") {
        return null;
      }
      return (
        <Fragment key={index}>
          <span className="term-literal">{text.slice(1, -1)}</span>
          {/* In a column of only this type, the same tag would be on every row */}
          {type !== columnType && <span className="term-type">{type}</span>}
        </Fragment>
      );
    }
    if (role === "punctuation") {
      return text;
    }
    if (type === "null") {
      return (
        <span key={index} className="term-null" title={t("nullValue")}>
          {text}
        </span>
      );
    }
    const className = role === "content" ? CONTENT_CLASS[type] : "term-" + role;
    const address = iri === undefined ? undefined : webAddressOf(iri);
    return address !== undefined ? (
      <a
        key={index}
        className={className}
        href={address}
        target="_blank"
        rel="noreferrer"
        title={address}
      >
        {text}
      </a>
    ) : (
      <span key={index} className={className}>
        {text}
      </span>
    );
  });
}
