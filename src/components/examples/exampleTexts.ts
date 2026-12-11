import { urlOfExampleFile } from "./files/listOfExamples";

const texts = new Map<string, Promise<string>>();

/**
 * Fetches the text of an example file, by its path relative to the directory of the examples
 *
 * A file is fetched once, for the preview and for the search alike.
 */
export function fetchExampleFile(path: string): Promise<string> {
  let text = texts.get(path);
  if (text === undefined) {
    text = fetch(urlOfExampleFile(path)).then((response) => {
      if (!response.ok) {
        throw new Error(`Cannot fetch the example file ${path}`);
      }
      return response.text();
    });
    // A request that failed is made again when the file is next asked for
    text.catch(() => texts.delete(path));
    texts.set(path, text);
  }
  return text;
}
