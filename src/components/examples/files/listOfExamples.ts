/**
 * The URL of every example file, by its path relative to this directory
 */
const fileURLs = import.meta.glob("./**/*.{rls,csv,ttl,json}", {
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
            program: "findCommonAncestors.rls",
          },
          {
            name: "Names, text and numbers",
            summary:
              "The values a fact can hold, and conditions that compare them.",
            program: "firstSteps/values.rls",
          },
          {
            name: "Computing values",
            summary: "Arithmetic, functions and formatted text in rules.",
            program: "firstSteps/computing.rls",
          },
          {
            name: "Negation",
            summary: "Conditions that are true when a fact is missing.",
            program: "firstSteps/negation.rls",
          },
          {
            name: "Parameters",
            summary:
              "Name the values a program depends on, and change them in one place.",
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
            name: "Sums: each value once, or once per item",
            summary: 'What #sum and #avg add up, and how "per" changes it.',
            program: "aggregates/scopes.rls",
          },
          {
            name: "Shortest paths in a graph",
            summary:
              "Numbers, aggregates and a rule that knows when to stop, in one program.",
            program: "shortestPathsInGraph.rls",
          },
        ],
      },
      {
        name: "Reading and writing data",
        examples: [
          {
            name: "Reading a CSV file",
            summary:
              "Import the rows of a file as facts, with a format for each column.",
            program: "data/csv/program.rls",
            inputs: ["data/csv/people.csv", "data/csv/parents.csv"],
          },
          {
            name: "Headers, missing values, chosen rows",
            summary:
              "Find columns by their header, read empty cells, and keep only some rows.",
            program: "data/headers/program.rls",
            inputs: ["data/headers/staff.csv"],
          },
          {
            name: "Writing results to a file",
            summary:
              "Say with @export how the facts of a predicate are written, and download the file.",
            program: "data/export.rls",
          },
        ],
      },
      {
        name: "Linked data: RDF and SPARQL",
        examples: [
          {
            name: "Names and prefixes",
            summary:
              "IRIs are web addresses used as names; a prefix keeps them short.",
            program: "linkedData/names.rls",
          },
          {
            name: "Reading an RDF file",
            summary:
              "Statements with three parts become facts with three arguments.",
            program: "linkedData/rdf/program.rls",
            inputs: ["linkedData/rdf/family.ttl"],
          },
          {
            name: "Common ancestors from Wikidata",
            summary:
              "Ask Wikidata for the parents of Ada Lovelace and Moby, with SPARQL queries.",
            program: "findCommonAncestorsWikidata.rls",
            online: true,
          },
          {
            name: "Who influenced whom",
            summary:
              "Ask an online service only about the people a program has reached.",
            program: "boundSparqlImports.rls",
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
              "Exact decimals, doubles and floats, and whole numbers of any size.",
            program: "values/numbers.rls",
          },
          {
            name: "Same value or same number",
            summary: "= asks for the same value, == for the same number.",
            program: "values/equalities.rls",
          },
          {
            name: "Text",
            summary:
              "Tidy texts, take them apart, put them together, and choose them by language.",
            program: "values/text.rls",
          },
          {
            name: "Dates and durations",
            summary:
              "Write dates and times, compute with them, read their parts.",
            program: "values/dates.rls",
          },
          {
            name: "Values without a name",
            summary: "Rules that add facts about a thing that no fact names.",
            program: "values/nulls.rls",
          },
        ],
      },
      {
        name: "Values with parts",
        examples: [
          {
            name: "Tuples",
            summary:
              "Values made of several parts in a row: take them apart, build them, read a part.",
            program: "structures/tuples.rls",
          },
          {
            name: "Maps",
            summary: "Values whose parts have names.",
            program: "structures/maps.rls",
          },
          {
            name: "Collecting a group into one value",
            summary: "#tuple and #map gather the values of a group.",
            program: "structures/collections.rls",
          },
          {
            name: "Lists",
            summary:
              "Tuples as lists: grown with APPEND, read by position, cut with SUBTUPLE.",
            program: "structures/lists.rls",
          },
          {
            name: "Reading JSON",
            summary:
              "The objects of a JSON document become facts, its arrays become tuples.",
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
            summary: "Give the columns of a predicate names and types.",
            program: "declarations/namedArguments.rls",
          },
          {
            name: "Rules that can never add a fact",
            summary:
              "Nemo warns about a rule that asks for values a column cannot hold.",
            program: "declarations/neverFire.rls",
          },
          {
            name: "Imports that fit a declaration",
            summary: "A declaration checks what an import reads.",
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
            summary: "Tell persons from towns, though both are names.",
            program: "types/typeNames.rls",
          },
          {
            name: "Type names for tuples and maps",
            summary: "Name the shape of a value with parts.",
            program: "types/structureTypes.rls",
          },
          {
            name: "One type or another",
            summary: "A type name that covers several others.",
            program: "types/alternatives.rls",
          },
          {
            name: "Types that contain themselves",
            summary: "The type of formulas nested to any depth.",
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
            summary: "Module names follow the folders of their files.",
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
              "Rounding, division with a remainder, numbers from text, powers and roots.",
            program: "functions/numbers.rls",
          },
          {
            name: "Regular expressions",
            summary: "Check and rewrite text with patterns.",
            program: "functions/regex.rls",
          },
          {
            name: "Datatypes and language tags",
            summary:
              "Ask what kind of value something is, and build values of a kind.",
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
              "Loads an RDF file from the web and builds text with formatted strings.",
            program: "wikipediaTitlesVsLabels.rls",
            online: true,
          },
          {
            name: "Old trees in Dresden",
            summary:
              "Reads a CSV file of the city's trees and looks up their species in Wikidata.",
            program: "oldLimeTrees.rls",
            online: true,
          },
          {
            name: "Winning streaks in sports",
            summary:
              "Counts wins in a row with aggregates, which a SPARQL query alone cannot do.",
            program: "longestWinningStreaks.rls",
            online: true,
          },
          {
            name: "CO2 emissions by country",
            summary:
              "Matches a CSV file of company emissions with Wikidata and adds them up.",
            program: "carbonMajorCountries.rls",
            online: true,
          },
          {
            name: "Empty classes in Wikidata",
            summary:
              "Follows subclass statements to find classes that cannot have members.",
            program: "emptyWikidataClasses.rls",
            online: true,
          },
          {
            name: "Persons with two Nobel Prizes",
            summary:
              "Reads Wikidata statements with their dates; can be tried offline.",
            program: "personsWithTwoNobelPrizes.rls",
            online: true,
          },
          {
            name: "Conflicts of interest from DBLP",
            summary:
              "Asks the publication database DBLP who has written papers together.",
            program: "conflictsOfInterestFromDblp.rls",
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
              "The reasoning rules of a research paper, written as Nemo rules.",
            program: "elCalcCSV.rls",
            online: true,
          },
          {
            name: "OWL EL reasoning from OWL/RDF",
            summary:
              "Reads an ontology from its RDF form, then reasons over it.",
            program: "elCalcOWLRDF.rls",
            online: true,
          },
          {
            name: "Division by zero in a Java program",
            summary:
              "Follows values through the syntax tree of a program to find a mistake.",
            program: "div-by-zero.rls",
            online: true,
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
