/**
 * The URL of every example file, by its path relative to this directory
 */
const fileURLs = import.meta.glob("./**/*.{rls,csv,tsv,ttl,json}", {
  query: "?url",
  import: "default",
  eager: true,
}) as Record<string, string>;

/**
 * Returns the URL of an example file, by its path relative to this directory
 */
export function urlOfExampleFile(path: string) {
  const url = fileURLs["./" + path];
  if (url === undefined) {
    throw new Error(`There is no example file ${path}`);
  }
  return url;
}

/**
 * An example program, with the files it reads
 *
 * `program` and `inputs` are paths relative to this directory. An input file is added to the
 * input files under its path relative to the directory of the program, as which the program
 * reads it: a module as `@use name`, a data file as the resource of an import.
 */
export interface Example {
  name: string;
  /** One line on what the reader learns, shown under the name */
  summary: string;
  program: string;
  inputs?: string[];
  /** Whether the program reads data from the internet when it runs */
  online?: boolean;
}

/**
 * Examples about one topic, a chapter of the list
 */
export interface ExampleGroup {
  name: string;
  examples: Example[];
}

/**
 * A part of the list
 *
 * The groups of a numbered part are meant to be read in order: they are shown as chapters 1, 2, …
 * and their examples as 1.1, 1.2, ….
 */
export interface ExamplePart {
  name: string;
  isNumbered: boolean;
  groups: ExampleGroup[];
}

export const exampleParts: ExamplePart[] = [
  {
    name: "Learn Nemo step by step",
    isNumbered: true,
    groups: [
      {
        name: "First steps",
        examples: [
          {
            name: "Facts and rules",
            summary:
              "State facts about a family, and let rules find the ancestors.",
            program: "firstSteps/findCommonAncestors.rls",
          },
          {
            name: "Constants, strings and numbers",
            summary:
              "Write constants, strings and numbers, and compare them in rules.",
            program: "firstSteps/values.rls",
          },
          {
            name: "Computing values",
            summary:
              "Compute values with arithmetic, functions and formatted strings.",
            program: "firstSteps/computing.rls",
          },
          {
            name: "Negation",
            summary: "Use not to find where a matching fact is absent.",
            program: "firstSteps/negation.rls",
          },
          {
            name: "Parameters",
            summary:
              "Configure a program with parameters you can change in one place.",
            program: "firstSteps/parameters.rls",
          },
        ],
      },
      {
        name: "Counting and adding up",
        examples: [
          {
            name: "Counting per group",
            summary:
              "Aggregates such as #count, #min and #max combine many values into one.",
            program: "aggregates/counting.rls",
          },
          {
            name: "Adding up repeated values",
            summary:
              'How to use "per" to add repeated values',
            program: "aggregates/scopes.rls",
          },
          {
            name: "Shortest paths in a graph",
            summary:
              "Find minimum path costs with recursive rules and aggregates.",
            program: "aggregates/shortestPathsInGraph.rls",
          },
        ],
      },
      {
        name: "Reading and writing data",
        examples: [
          {
            name: "Reading a CSV file",
            summary:
              "Import the rows of a file as facts.",
            program: "data/csv/program.rls",
            inputs: ["data/csv/people.csv", "data/csv/parents.csv"],
          },
          {
            name: "Headers, missing values and filters",
            summary:
              "Select columns by their headers, handle empty cells and filter rows.",
            program: "data/headers/program.rls",
            inputs: ["data/headers/staff.csv"],
          },
          {
            name: "Writing results to a file",
            summary: "Choose output files and formats with @export.",
            program: "data/export.rls",
          },
        ],
      },
      {
        name: "Linked data: RDF and SPARQL",
        examples: [
          {
            name: "Constants and prefixes",
            summary: "Use IRIs as constants and abbreviate them with prefixes.",
            program: "linkedData/names.rls",
          },
          {
            name: "Reading an RDF file",
            summary:
              "Import RDF triples as facts with a subject, predicate and object.",
            program: "linkedData/rdf/program.rls",
            inputs: ["linkedData/rdf/family.ttl"],
          },
          {
            name: "Common ancestors from Wikidata",
            summary:
              "Ask Wikidata for the parents of Ada Lovelace and Moby, with SPARQL queries.",
            program: "linkedData/findCommonAncestorsWikidata.rls",
            online: true,
          },
          {
            name: "Who influenced whom",
            summary: "Use facts derived by rules to restrict SPARQL imports.",
            program: "linkedData/boundSparqlImports.rls",
            online: true,
          },
        ],
      },
      {
        name: "Kinds of values",
        examples: [
          {
            name: "Numbers",
            summary:
              "Decimals, doubles and floats, and whole numbers of any size.",
            program: "values/numbers.rls",
          },
          {
            name: "Same value or same number",
            summary: "= asks for the same value, == for the same number.",
            program: "values/equalities.rls",
          },
          {
            name: "Strings",
            summary:
              "Transform strings, combine them and select labels by language.",
            program: "values/text.rls",
          },
          {
            name: "Dates and durations",
            summary:
              "Write dates and times, compute with them, read their parts.",
            program: "values/dates.rls",
          },
          {
            name: "Existential rules and nulls",
            summary:
              "Use nulls to represent values known to exist but not identified.",
            program: "values/nulls.rls",
          },
        ],
      },
      {
        name: "Structured values",
        examples: [
          {
            name: "Tuples",
            summary:
              "Build tuples, match their structure and access their elements.",
            program: "structures/tuples.rls",
          },
          {
            name: "Maps",
            summary: "Associate keys with values in a map.",
            program: "structures/maps.rls",
          },
          {
            name: "Collecting a group into one value",
            summary: "#tuple and #map gather the values of a group.",
            program: "structures/collections.rls",
          },
          {
            name: "Lists",
            summary: "Use APPEND and SUBTUPLE to build and read lists.",
            program: "structures/lists.rls",
          },
          {
            name: "Reading JSON",
            summary:
              "Import JSON records, with arrays as tuples and nested objects as maps.",
            program: "structures/json/program.rls",
            inputs: ["structures/json/projects.json"],
          },
        ],
      },
      {
        name: "Declarations",
        examples: [
          {
            name: "Declarations and named arguments",
            summary: "Give predicate arguments names and types.",
            program: "declarations/namedArguments.rls",
          },
          {
            name: "Rules that never apply",
            summary:
              "Find impossible rule conditions with Nemo's type warnings.",
            program: "declarations/neverFire.rls",
          },
          {
            name: "Imports and declarations",
            summary: "Check imported values against a predicate declaration.",
            program: "declarations/imports/program.rls",
            inputs: ["declarations/imports/people.csv"],
          },
        ],
      },
      {
        name: "Type names",
        examples: [
          {
            name: "Type names",
            summary:
              "Distinguish people from towns, even though both use constants.",
            program: "types/typeNames.rls",
          },
          {
            name: "Type names for tuples and maps",
            summary: "Define types for structured values.",
            program: "types/structureTypes.rls",
          },
          {
            name: "One type or another",
            summary: "Accept several types with a union type.",
            program: "types/alternatives.rls",
          },
          {
            name: "Types that contain themselves",
            summary: "Describe formulas of any depth with a recursive type.",
            program: "types/recursiveTypes.rls",
          },
          {
            name: "Testing a value against a type",
            summary: "isType keeps the values that fit a type.",
            program: "types/typeTests.rls",
          },
        ],
      },
      {
        name: "Modules",
        examples: [
          {
            name: "A module inside a program",
            summary:
              "Write a set of rules once, and use it for different predicates.",
            program: "modules/blocks.rls",
          },
          {
            name: "A module in its own file",
            summary: "Use the rules of another file, and set its parameters.",
            program: "modules/instances.rls",
            inputs: ["modules/hops.rls"],
          },
          {
            name: "A folder of modules",
            summary: "Find module files with paths such as graph::closure.",
            program: "modules/library/program.rls",
            inputs: [
              "modules/library/graph/closure.rls",
              "modules/library/graph/reach.rls",
            ],
          },
        ],
      },
      {
        name: "More functions",
        examples: [
          {
            name: "Number functions",
            summary:
              "Round values, compute remainders and parse numbers from strings.",
            program: "functions/numbers.rls",
          },
          {
            name: "Regular expressions",
            summary:
              "Match and replace parts of strings with regular expressions.",
            program: "functions/regex.rls",
          },
          {
            name: "Datatypes and language tags",
            summary:
              "Inspect datatypes and language tags, and construct typed values.",
            program: "functions/datatypes.rls",
          },
          {
            name: "Random values and the current time",
            summary:
              "Random numbers, new identifiers, and the time of the run.",
            program: "functions/random.rls",
          },
        ],
      },
    ],
  },
  {
    name: "Complete programs",
    isNumbered: false,
    groups: [
      {
        name: "Wikidata and other online sources",
        examples: [
          {
            name: "Wikipedia titles and Wikidata labels",
            summary:
              "Import an RDF file and compare labels using string functions.",
            program: "online/wikipediaTitlesVsLabels.rls",
            online: true,
          },
          {
            name: "Old trees in Dresden",
            summary:
              "Match the city's tree records with species from Wikidata.",
            program: "online/oldLimeTrees.rls",
            online: true,
          },
          {
            name: "Winning streaks in sports",
            summary:
              "Find consecutive wins with recursive rules and aggregates.",
            program: "online/longestWinningStreaks.rls",
            online: true,
          },
          {
            name: "Emissions by country",
            summary:
              "Group Carbon Majors emissions by each producer's country in Wikidata.",
            program: "online/carbonMajorCountries.rls",
            online: true,
          },
          {
            name: "Empty classes in Wikidata",
            summary:
              "Follow subclass statements to find classes that cannot have members.",
            program: "online/emptyWikidataClasses.rls",
            online: true,
          },
          {
            name: "People with two Nobel Prizes",
            summary:
              "Compare dated Wikidata statements, or try a small offline dataset.",
            program: "online/personsWithTwoNobelPrizes.rls",
            online: true,
          },
          {
            name: "Conflicts of interest from DBLP",
            summary:
              "Use DBLP coauthorship data to flag potential reviewer conflicts.",
            program: "online/conflictsOfInterestFromDblp.rls",
            online: true,
          },
        ],
      },
      {
        name: "Ontologies and program analysis",
        examples: [
          {
            name: "OWL EL reasoning from prepared CSV files",
            summary:
              "Derive subclass relations using a published reasoning calculus.",
            program: "analysis/elCalcCSV.rls",
            online: true,
          },
          {
            name: "OWL EL reasoning from OWL/RDF",
            summary: "Read an ontology from RDF and derive subclass relations.",
            program: "analysis/elCalcOWLRDF.rls",
            online: true,
          },
          {
            name: "Division by zero in a Java program",
            summary:
              "Follow values through a Java program to detect division by zero.",
            program: "analysis/divByZero/program.rls",
            inputs: [
              "analysis/divByZero/AST.tsv",
              "analysis/divByZero/Def.tsv",
              "analysis/divByZero/DefUse.tsv",
            ],
          },
        ],
      },
    ],
  },
];

/**
 * An example with its place in the list
 */
export interface ListedExample {
  example: Example;
  group: ListedGroup;
  /** Its number, such as "2.1", in a numbered part */
  number: string | undefined;
  /** Its position among all examples */
  index: number;
}

/**
 * A group with its place in the list
 */
export interface ListedGroup {
  group: ExampleGroup;
  /** Its number, such as "2", in a numbered part */
  number: string | undefined;
  examples: ListedExample[];
}

/**
 * A part with its groups in their places
 */
export interface ListedPart {
  part: ExamplePart;
  groups: ListedGroup[];
}

/**
 * Every example in the order of the list
 */
export const listedExamples: ListedExample[] = [];

/**
 * The parts of the list, with the numbers of their groups and examples
 */
export const listedParts: ListedPart[] = exampleParts.map((part) => ({
  part,
  groups: part.groups.map((group, groupIndex) => {
    const groupNumber = part.isNumbered ? String(groupIndex + 1) : undefined;
    const listedGroup: ListedGroup = {
      group,
      number: groupNumber,
      examples: [],
    };
    for (const [exampleIndex, example] of group.examples.entries()) {
      const listed: ListedExample = {
        example,
        group: listedGroup,
        number:
          groupNumber === undefined
            ? undefined
            : `${groupNumber}.${exampleIndex + 1}`,
        index: listedExamples.length,
      };
      listedGroup.examples.push(listed);
      listedExamples.push(listed);
    }
    return listedGroup;
  }),
}));
