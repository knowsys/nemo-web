/**
 * Returns a count with a comma between groups of three digits, as in `126,752`
 */
export function separated(count: number) {
  return count.toLocaleString("en-US");
}
