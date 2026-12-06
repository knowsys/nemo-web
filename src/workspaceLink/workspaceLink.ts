/**
 * The workspace in the link of the page: the program and the input files, in the fragment
 *
 * The fragment is `v1.` and then the workspace as JSON, compressed with raw deflate and written in
 * base64url. Links of earlier versions hold only the program, in base64; they never contain a dot,
 * and are still read.
 */

const PREFIX = "v1.";

/**
 * The greatest length of the fragment, in characters
 *
 * Firefox takes URLs of up to 1 MB by default, Chromium of up to 2 MB, beyond which it silently
 * drops the URL on reload.
 */
export const MAX_LINK_LENGTH = 1_000_000;

export interface LinkedFile {
  name: string;
  text: string;
}

export interface LinkedWorkspace {
  program: string;
  files: LinkedFile[];
}

async function transform(
  bytes: Uint8Array,
  stream: CompressionStream | DecompressionStream,
) {
  const output = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(output).arrayBuffer());
}

/**
 * Returns text compressed with raw deflate
 */
export function deflate(text: string) {
  return transform(
    new TextEncoder().encode(text),
    new CompressionStream("deflate-raw"),
  );
}

async function inflate(bytes: Uint8Array) {
  return new TextDecoder().decode(
    await transform(bytes, new DecompressionStream("deflate-raw")),
  );
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  // In chunks, as a call takes only so many arguments
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(text: string) {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

/**
 * Returns the fragment of the link of a workspace, without its `#`
 */
export async function encodeWorkspace({
  program,
  files,
}: LinkedWorkspace): Promise<string> {
  const json = JSON.stringify({
    program,
    files: files.map(({ name, text }) => [name, text]),
  });
  return PREFIX + toBase64Url(await deflate(json));
}

function isWorkspaceJson(
  value: unknown,
): value is { program: string; files: [string, string][] } {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const { program, files } = value as Record<string, unknown>;
  return (
    typeof program === "string" &&
    Array.isArray(files) &&
    files.every(
      (file) =>
        Array.isArray(file) &&
        file.length === 2 &&
        typeof file[0] === "string" &&
        typeof file[1] === "string",
    )
  );
}

/**
 * Returns the workspace of the fragment of a link, without its `#`, or `undefined` for none
 *
 * Throws for a fragment that cannot be read, such as that of a link cut short.
 */
export async function decodeWorkspace(
  fragment: string,
): Promise<LinkedWorkspace | undefined> {
  // Some apps escape the characters of links they pass on
  const text = fragment.includes("%") ? decodeURIComponent(fragment) : fragment;
  if (text === "") {
    return undefined;
  }
  if (!text.startsWith(PREFIX)) {
    return { program: atob(text), files: [] };
  }
  const value: unknown = JSON.parse(
    await inflate(fromBase64Url(text.slice(PREFIX.length))),
  );
  if (!isWorkspaceJson(value)) {
    throw new Error("The link does not hold a workspace");
  }
  return {
    program: value.program,
    files: value.files.map(([name, text]) => ({ name, text })),
  };
}
