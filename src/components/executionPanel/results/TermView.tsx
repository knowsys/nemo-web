import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { abbreviate, Prefix, tokenizeTerm, xsdNameOf } from "./terms";

/**
 * Returns the address of an IRI that a browser can open, if it is one
 */
function webAddressOf(iri: string) {
  return /^https?:\/\//.test(iri) ? iri : undefined;
}

interface IriViewProps {
  iri: string;
  isBare: boolean;
  prefixes: Prefix[];
  className: string;
}

/**
 * An IRI: under a prefix of the program if one fits, as a link if it is a web address
 */
function IriView({ iri, isBare, prefixes, className }: IriViewProps) {
  const abbreviated = isBare ? undefined : abbreviate(iri, prefixes);
  const address = webAddressOf(iri);
  const content =
    abbreviated !== undefined ? (
      <>
        <span className="term-prefix">{abbreviated.prefix}</span>:
        {abbreviated.local}
      </>
    ) : isBare || address !== undefined ? (
      // A link shows its address without the angle brackets of term syntax
      iri
    ) : (
      `<${iri}>`
    );
  return address !== undefined ? (
    <a
      className={className}
      href={address}
      target="_blank"
      rel="noreferrer"
      title={address}
    >
      {content}
    </a>
  ) : (
    <span className={className}>{content}</span>
  );
}

export interface TermViewProps {
  /** The value in term syntax */
  term: string;
  prefixes: Prefix[];
  /** The type of the column as the engine infers it, which a literal of that datatype need not repeat */
  columnType?: string;
}

/**
 * A value of the results, coloured by kind as in the editor and shortened where it can be:
 * IRIs under the prefixes of the program, literals of XML Schema datatypes, such as dates,
 * without their datatype IRI
 */
export function TermView({ term, prefixes, columnType }: TermViewProps) {
  const { t } = useTranslation("executionPanel");
  const tokens = useMemo(() => tokenizeTerm(term), [term]);

  return tokens.map((token, index) => {
    switch (token.kind) {
      case "iri":
      case "label":
        return (
          <IriView
            key={index}
            iri={token.iri}
            isBare={token.isBare}
            prefixes={prefixes}
            className={"term-" + token.kind}
          />
        );
      case "typed": {
        const xsdName = xsdNameOf(token.datatype);
        if (xsdName === undefined) {
          return (
            <span key={index}>
              <span className="term-string">{token.quoted}</span>^^
              <IriView
                iri={token.datatype}
                isBare={false}
                prefixes={prefixes}
                className="term-iri"
              />
            </span>
          );
        }
        // In a column of only this datatype, the same tag would be on every row
        const isTypeShown = columnType?.trim() !== xsdName.toLowerCase();
        return (
          <span key={index}>
            <span className="term-literal">{token.lexical}</span>
            {isTypeShown && <span className="term-datatype">{xsdName}</span>}
          </span>
        );
      }
      case "null":
        return (
          <span key={index} className="term-null" title={t("nullValue")}>
            {token.text}
          </span>
        );
      case "punctuation":
        return token.text;
      default:
        return (
          <span key={index} className={"term-" + token.kind}>
            {token.text}
          </span>
        );
    }
  });
}
