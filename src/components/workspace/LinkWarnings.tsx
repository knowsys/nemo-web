import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Toast, ToastContainer } from "react-bootstrap";
import type { InputFile } from "../../InputFilesContext/InputFilesContext";
import type { LeftOutFiles } from "../../workspaceLink/useWorkspaceLink";
import { PROGRAM_ID } from "./files";
import "./LinkWarnings.css";

export interface LinkWarningsProps {
  leftOut: LeftOutFiles;
  inputs: InputFile[];
  /** Whether the page opened with a link it could not read */
  isLinkDamaged: boolean;
  isSidebarShown: boolean;
  onShowFiles: () => void;
}

/**
 * Warns that files do not fit in the link, as one more stops fitting, and that the link the page
 * opened with could not be read
 */
export function LinkWarnings({
  leftOut,
  inputs,
  isLinkDamaged,
  isSidebarShown,
  onShowFiles,
}: LinkWarningsProps) {
  const { t } = useTranslation("files");
  const [isDamagedShown, setIsDamagedShown] = useState(isLinkDamaged);
  const [isLeftOutShown, setIsLeftOutShown] = useState(false);
  const knownLeftOutRef = useRef<ReadonlySet<string>>(new Set());

  useEffect(() => {
    const isAdded = Array.from(leftOut.keys()).some(
      (id) => !knownLeftOutRef.current.has(id),
    );
    knownLeftOutRef.current = new Set(leftOut.keys());
    if (isAdded) {
      setIsLeftOutShown(true);
    } else if (leftOut.size === 0) {
      setIsLeftOutShown(false);
    }
  }, [leftOut]);

  const names = Array.from(leftOut.keys())
    .map((id) =>
      id === PROGRAM_ID
        ? t("editor:program")
        : inputs.find((input) => input.id === id)?.resource,
    )
    .filter((name) => name !== undefined);

  return (
    <ToastContainer
      position="bottom-end"
      containerPosition="fixed"
      className="link-warnings p-3"
    >
      <Toast show={isDamagedShown} onClose={() => setIsDamagedShown(false)}>
        <Toast.Header>
          <i
            className="bi-exclamation-triangle-fill text-danger me-2"
            aria-hidden="true"
          />
          <strong className="me-auto">{t("linkDamagedTitle")}</strong>
        </Toast.Header>
        <Toast.Body>{t("linkDamaged")}</Toast.Body>
      </Toast>
      <Toast
        show={isLeftOutShown && names.length > 0}
        onClose={() => setIsLeftOutShown(false)}
      >
        <Toast.Header>
          <i
            className="bi-exclamation-triangle-fill text-warning me-2"
            aria-hidden="true"
          />
          <strong className="me-auto">{t("notInLinkTitle")}</strong>
        </Toast.Header>
        <Toast.Body>
          {t("notInLink", {
            names: names.join(", "),
            interpolation: { escapeValue: false },
          })}
          {!isSidebarShown && (
            <div className="mt-2">
              <Button
                size="sm"
                variant="outline-secondary"
                onClick={() => {
                  setIsLeftOutShown(false);
                  onShowFiles();
                }}
              >
                {t("editor:showFiles")}
              </Button>
            </div>
          )}
        </Toast.Body>
      </Toast>
    </ToastContainer>
  );
}
