/**
 * Returns the text of a file, or `undefined` for a binary file, which has zero bytes
 */
export async function readText(file: Blob): Promise<string | undefined> {
  const start = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
  if (start.includes(0)) {
    return undefined;
  }
  return await file.text();
}
