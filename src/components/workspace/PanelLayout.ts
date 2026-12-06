/**
 * How the output panel takes up the workspace below the editor: at the height the user gave it,
 * as its header alone, or in place of the editor
 */
export type PanelLayout = "normal" | "collapsed" | "maximized";

export function isPanelLayout(value: unknown): value is PanelLayout {
  return value === "normal" || value === "collapsed" || value === "maximized";
}
