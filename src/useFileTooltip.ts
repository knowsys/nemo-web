import { useTranslation } from "react-i18next";
import { isModuleFile } from "./isModuleFile";

/**
 * Returns a function that gives the tooltip of an input file by its resource: whether it is a
 * module or another file, and the directive with which a program reads it
 */
export function useFileTooltip() {
  const { t } = useTranslation("files");
  return (resource: string) =>
    isModuleFile(resource)
      ? t("moduleTooltip")
      : t("dataFileTooltip", {
          name: resource,
          interpolation: { escapeValue: false },
        });
}
