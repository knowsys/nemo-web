import { DefaultSuspense } from "../DefaultSuspense";
import { LazyMonacoWrapper } from "./LazyMonacoWrapper";
import type { ModelText } from "./createMonacoEditor";

export interface ReadOnlyEditorProps {
  darkMode: boolean;
  /** The texts of the editor, as for `MonacoWrapper` */
  files: ModelText[];
  /** The URI of the text the editor shows */
  activeUri: string | undefined;
}

export function ReadOnlyEditor({
  darkMode,
  files,
  activeUri,
}: ReadOnlyEditorProps) {
  return (
    <DefaultSuspense>
      <LazyMonacoWrapper
        darkMode={darkMode}
        files={files}
        activeUri={activeUri}
        additionalMonacoOptions={{
          readOnly: true,
          minimap: {
            enabled: false,
          },
        }}
      />
    </DefaultSuspense>
  );
}
