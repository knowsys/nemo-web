/**
 * Reading the values of results, as Nemo writes them in its term syntax, for display
 */

export const XSD_NAMESPACE = "http://www.w3.org/2001/XMLSchema#";

/**
 * A part of a value in term syntax
 *
 * - `iri`: an IRI, bare like `ab` or in angle brackets like `<2ab>`, the brackets left out of `iri`
 * - `label`: the IRI that labels a tuple or map, such as `stop` in `stop("Hbf", 1)`
 * - `string`: a string with its quotes, as written
 * - `language`: the language tag of a string, such as `@de`
 * - `typed`: a literal of a datatype, such as `"2024-03-01"^^<…#date>`
 * - `punctuation`: brackets, commas, `=`, and spaces between them
 */
export type TermToken =
  | { kind: "iri" | "label"; iri: string; isBare: boolean }
  | { kind: "typed"; lexical: string; quoted: string; datatype: string }
  | {
      kind:
        | "string"
        | "language"
        | "number"
        | "boolean"
        | "null"
        | "punctuation";
      text: string;
    };

const PATTERNS = {
  punctuation: /[\s(){},=]+/y,
  string: /"(?:[^"\\]|\\.)*"/y,
  language: /@[A-Za-z0-9-]+/y,
  datatype: /\^\^<([^>]*)>/y,
  iri: /<([^>]*)>/y,
  null: /_:[^\s(){},=]+/y,
  number: /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[df]?(?![\w-])/y,
  name: /[A-Za-z_][\w-]*/y,
};

function matchAt(pattern: RegExp, text: string, index: number) {
  pattern.lastIndex = index;
  return pattern.exec(text);
}

/**
 * Splits a value in term syntax into its parts
 *
 * Text it does not recognize becomes punctuation, so that every character is kept.
 */
export function tokenizeTerm(term: string): TermToken[] {
  const tokens: TermToken[] = [];
  let index = 0;
  const push = (token: TermToken, length: number) => {
    tokens.push(token);
    index += length;
  };
  while (index < term.length) {
    let match: RegExpExecArray | null;
    if ((match = matchAt(PATTERNS.punctuation, term, index))) {
      push({ kind: "punctuation", text: match[0] }, match[0].length);
    } else if ((match = matchAt(PATTERNS.string, term, index))) {
      const quoted = match[0];
      const end = index + quoted.length;
      const datatype = matchAt(PATTERNS.datatype, term, end);
      if (datatype) {
        push(
          {
            kind: "typed",
            lexical: quoted.slice(1, -1).replace(/\\(.)/g, "$1"),
            quoted,
            datatype: datatype[1],
          },
          quoted.length + datatype[0].length,
        );
        continue;
      }
      push({ kind: "string", text: quoted }, quoted.length);
      const language = matchAt(PATTERNS.language, term, end);
      if (language) {
        push({ kind: "language", text: language[0] }, language[0].length);
      }
    } else if (
      (match = matchAt(PATTERNS.iri, term, index)) ||
      (match = matchAt(PATTERNS.name, term, index))
    ) {
      const isBare = match[1] === undefined;
      const next = term[index + match[0].length];
      // Bare, these are booleans: the IRIs of these names are written in angle brackets
      if (isBare && (match[0] === "true" || match[0] === "false")) {
        push({ kind: "boolean", text: match[0] }, match[0].length);
        continue;
      }
      push(
        {
          kind: next === "(" || next === "{" ? "label" : "iri",
          iri: isBare ? match[0] : match[1],
          isBare,
        },
        match[0].length,
      );
    } else if ((match = matchAt(PATTERNS.null, term, index))) {
      push({ kind: "null", text: match[0] }, match[0].length);
    } else if ((match = matchAt(PATTERNS.number, term, index))) {
      push({ kind: "number", text: match[0] }, match[0].length);
    } else {
      push({ kind: "punctuation", text: term[index] }, 1);
    }
  }
  return tokens;
}

/**
 * A prefix of a program, such as `ex` for `http://example.org/` after `@prefix ex: <http://example.org/> .`
 */
export interface Prefix {
  name: string;
  namespace: string;
}

/**
 * Returns the prefixes a program declares, longest namespace first
 *
 * A name declared twice keeps its first namespace, so that each name stands for one namespace.
 */
export function prefixesOf(programText: string): Prefix[] {
  const prefixes = new Map<string, string>();
  for (const line of programText.split("\n")) {
    if (line.trimStart().startsWith("%")) {
      continue;
    }
    for (const match of line.matchAll(
      /@prefix\s+([A-Za-z_][\w.-]*)?:\s*<([^>]*)>/g,
    )) {
      const name = match[1] ?? "";
      if (!prefixes.has(name) && match[2] !== "") {
        prefixes.set(name, match[2]);
      }
    }
  }
  return Array.from(prefixes, ([name, namespace]) => ({
    name,
    namespace,
  })).sort((a, b) => b.namespace.length - a.namespace.length);
}

/**
 * Returns an IRI as a prefix and a local name, if one of the prefixes fits it and the rest of it can
 * stand as a local name
 */
export function abbreviate(
  iri: string,
  prefixes: Prefix[],
): { prefix: string; local: string } | undefined {
  for (const { name, namespace } of prefixes) {
    if (iri.startsWith(namespace)) {
      const local = iri.slice(namespace.length);
      if (/^[\w][\w-]*$/.test(local)) {
        return { prefix: name, local };
      }
    }
  }
  return undefined;
}

/**
 * Returns the name of a datatype of XML Schema, such as `date`, or `undefined` for another datatype
 */
export function xsdNameOf(datatype: string) {
  return datatype.startsWith(XSD_NAMESPACE)
    ? datatype.slice(XSD_NAMESPACE.length)
    : undefined;
}
