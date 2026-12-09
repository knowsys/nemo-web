import { useEffect, useState } from "react";
import type { InputFile } from "../../../InputFilesContext/InputFilesContext";
import { moduleNameOf } from "../../../moduleNameOf";
import { readText } from "../../../readText";
import { PROGRAM_ID } from "../files/files";
import {
  deflate,
  encodeWorkspace,
  LinkedFile,
  MAX_LINK_LENGTH,
} from "./workspaceLink";

/**
 * Why the link leaves out a file: it is too large, or it is no text
 */
export type LeftOutReason = "large" | "binary";

/**
 * The files the link leaves out, by their IDs, the program's included if it is too large itself
 */
export type LeftOutFiles = ReadonlyMap<string, LeftOutReason>;

/** How long the link waits for a pause in typing before it changes, in milliseconds */
const DELAY = 300;

/** The size beyond which a file is not read for the link, in bytes: no text this large compresses enough */
const MAX_READ_SIZE = MAX_LINK_LENGTH * 10;

/** What the JSON and the prefix around the files take of the link, generously, in characters */
const OVERHEAD = 1000;

/**
 * A file as the link would take it: its text and about how many characters it takes compressed,
 * or why the link cannot take it
 */
type Candidate = { text: string; length: number } | { reason: LeftOutReason };

/** The candidates of files, read once for each version of a file */
const candidates = new WeakMap<File, Promise<Candidate>>();

/**
 * Returns the number of characters a text takes compressed, in base64
 */
async function compressedLengthOf(text: string) {
  return Math.ceil(((await deflate(text)).length * 4) / 3);
}

function candidateOf(input: InputFile): Promise<Candidate> {
  let candidate = candidates.get(input.file);
  if (candidate === undefined) {
    candidate = (async (): Promise<Candidate> => {
      if (input.file.size > MAX_READ_SIZE) {
        return { reason: "large" };
      }
      try {
        const text = input.text ?? (await readText(input.file));
        if (text === undefined) {
          return { reason: "binary" };
        }
        return { text, length: await compressedLengthOf(text) };
      } catch (error) {
        console.warn("[useWorkspaceLink] Cannot read a file", error);
        return { reason: "binary" };
      }
    })();
    candidates.set(input.file, candidate);
  }
  return candidate;
}

/**
 * Returns the fragment of the link of a workspace, without its `#`, and the files it leaves out,
 * or no fragment if the program alone is too large
 *
 * Modules come first, which a program needs to run at all, then data files; smaller files come
 * before larger ones, so that as many fit as can.
 */
async function linkOf(
  program: string,
  inputs: InputFile[],
): Promise<{
  fragment: string | undefined;
  leftOut: Map<string, LeftOutReason>;
}> {
  const leftOut = new Map<string, LeftOutReason>();
  const read = await Promise.all(inputs.map(candidateOf));
  const order = inputs
    .map((input, index) => ({ input, candidate: read[index] }))
    .sort(
      (a, b) =>
        Number(moduleNameOf(b.input.resource) !== undefined) -
          Number(moduleNameOf(a.input.resource) !== undefined) ||
        ("length" in a.candidate ? a.candidate.length : 0) -
          ("length" in b.candidate ? b.candidate.length : 0),
    );

  let budget = MAX_LINK_LENGTH - (await compressedLengthOf(program)) - OVERHEAD;
  const texts = new Map<string, string>();
  for (const { input, candidate } of order) {
    if ("reason" in candidate) {
      leftOut.set(input.id, candidate.reason);
    } else if (candidate.length <= budget) {
      texts.set(input.id, candidate.text);
      budget -= candidate.length;
    } else {
      leftOut.set(input.id, "large");
    }
  }

  // Together, files compress at least about as well as apart; should the link still be too long,
  // the files added last are left out
  const included = order.filter(({ input }) => texts.has(input.id));
  for (;;) {
    const files: LinkedFile[] = inputs
      .filter((input) => texts.has(input.id))
      .map((input) => ({ name: input.resource, text: texts.get(input.id)! }));
    const fragment = await encodeWorkspace({ program, files });
    if (fragment.length <= MAX_LINK_LENGTH) {
      return { fragment, leftOut };
    }
    const last = included.pop();
    if (last === undefined) {
      leftOut.set(PROGRAM_ID, "large");
      return { fragment: undefined, leftOut };
    }
    texts.delete(last.input.id);
    leftOut.set(last.input.id, "large");
  }
}

function isSameLeftOut(a: LeftOutFiles, b: LeftOutFiles) {
  return (
    a.size === b.size &&
    Array.from(a).every(([id, reason]) => b.get(id) === reason)
  );
}

/**
 * Keeps the workspace in the link of the page, as far as it fits, and returns the files it leaves
 * out
 *
 * The link changes in place, without an entry in the history for every change, once typing pauses.
 */
export function useWorkspaceLink(
  program: string,
  inputs: InputFile[],
): LeftOutFiles {
  const [leftOut, setLeftOut] = useState<LeftOutFiles>(() => new Map());

  useEffect(() => {
    let isCurrent = true;
    const timeout = setTimeout(async () => {
      try {
        const link = await linkOf(program, inputs);
        if (!isCurrent) {
          return;
        }
        if (link.fragment !== window.location.hash.slice(1)) {
          const { pathname, search } = window.location;
          window.history.replaceState(
            window.history.state,
            "",
            pathname +
              search +
              (link.fragment === undefined ? "" : "#" + link.fragment),
          );
        }
        setLeftOut((previous) =>
          isSameLeftOut(previous, link.leftOut) ? previous : link.leftOut,
        );
      } catch (error) {
        console.warn("[useWorkspaceLink] Cannot update the link", error);
      }
    }, DELAY);
    return () => {
      isCurrent = false;
      clearTimeout(timeout);
    };
  }, [program, inputs]);

  return leftOut;
}
