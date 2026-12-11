import "./Examples.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, ButtonGroup, Col, Row } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "../../store";
import { selectDarkMode } from "../../store/preferences/selectors/selectDarkMode";
import { ReadOnlyEditor } from "../editor/ReadOnlyEditor";
import {
  Example,
  ListedExample,
  ListedGroup,
  listedExamples,
} from "./files/listOfExamples";
import {
  InputFile,
  textInputFile,
} from "../../InputFilesContext/InputFilesContext";
import { isModuleFile } from "../../isModuleFile";
import { useFileTooltip } from "../../useFileTooltip";
import { EditorTabs } from "../editor/EditorTabs";
import { fileIconOf } from "../editor/fileIconOf";
import type { ModelText } from "../editor/createMonacoEditor";
import { useStoredState } from "../workspace/useStoredState";
import { ExampleList } from "./ExampleList";
import { fetchExampleFile } from "./exampleTexts";

/**
 * An example as the editor takes it: the text of its program and its input files
 */
export interface LoadedExample {
  programText: string;
  inputs: InputFile[];
}

export interface ExamplesProps {
  onExampleChange: (example: LoadedExample | undefined) => void;
}

/**
 * A file of an example, under the name with which its program reads it
 */
interface ExampleFile {
  resource: string;
  text: string;
}

/**
 * The files of an example, its program first
 */
interface LoadedFiles {
  example: Example;
  files: ExampleFile[];
}

/**
 * The directory in which the language server sees the files of the examples,
 * apart from the program in the editor and its input files
 */
const EXAMPLES_DIRECTORY = "file:///.examples/";

/**
 * The name under which the language server sees the program of the example shown
 */
const PROGRAM_RESOURCE = "program.rls";

/**
 * Returns the directory part of a path, with its trailing slash
 */
function directoryOf(path: string) {
  return path.slice(0, path.lastIndexOf("/") + 1);
}

/**
 * Fetches the files of an example: its program first, then its input files
 */
async function loadExample(example: Example): Promise<ExampleFile[]> {
  const directory = directoryOf(example.program);
  return await Promise.all(
    [example.program, ...(example.inputs ?? [])].map(async (path, index) => {
      if (!path.startsWith(directory)) {
        throw new Error(`The input file ${path} is outside of ${directory}`);
      }
      return {
        resource: index === 0 ? PROGRAM_RESOURCE : path.slice(directory.length),
        text: await fetchExampleFile(path),
      };
    }),
  );
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

/**
 * Returns the number and name of an example, as its heading and the buttons that lead to it show them
 */
function titleOf({ example, number }: ListedExample) {
  return number === undefined ? example.name : `${number} ${example.name}`;
}

export function Examples({ onExampleChange }: ExamplesProps) {
  const { t } = useTranslation("examples");
  const fileTooltip = useFileTooltip();

  // The example last looked at is shown again when the examples are next opened
  const [currentProgram, setCurrentProgram] = useStoredState(
    "nemo-web.example",
    listedExamples[0].example.program,
    isString,
  );
  const current =
    listedExamples.find(({ example }) => example.program === currentProgram) ??
    listedExamples[0];
  const currentExample = current.example;

  const [openGroups, setOpenGroups] = useState<ReadonlySet<ListedGroup>>(
    () => new Set([current.group]),
  );
  const toggleGroup = useCallback((group: ListedGroup) => {
    setOpenGroups((open) => {
      const next = new Set(open);
      if (!next.delete(group)) {
        next.add(group);
      }
      return next;
    });
  }, []);

  /**
   * Shows an example, and the other examples of its group in the list
   */
  const select = useCallback(
    (listed: ListedExample) => {
      setCurrentProgram(listed.example.program);
      setOpenGroups((open) =>
        open.has(listed.group) ? open : new Set(open).add(listed.group),
      );
    },
    [setCurrentProgram],
  );

  const [loaded, setLoaded] = useState<LoadedFiles | undefined>();
  const [currentResource, setCurrentResource] = useState(PROGRAM_RESOURCE);

  const darkPreferred = useAppSelector(selectDarkMode);

  useEffect(() => {
    let isCleanedUp = false;

    loadExample(currentExample).then((files) => {
      if (isCleanedUp) {
        return;
      }

      setLoaded({ example: currentExample, files });
      const [program, ...inputs] = files;
      onExampleChange({
        programText: program.text,
        inputs: inputs.map(({ resource, text }) => ({
          ...textInputFile(resource, text),
          isOpenedWhenAdded: true,
        })),
      });
    });

    // The files of the previous example stay in view until the next one is loaded
    return () => {
      isCleanedUp = true;
      setCurrentResource(PROGRAM_RESOURCE);
      onExampleChange(undefined);
    };
  }, [currentExample, onExampleChange]);

  const files = useMemo(() => loaded?.files ?? [], [loaded]);

  // Each example has a directory of its own, so that its files open fresh
  const directory =
    loaded === undefined
      ? EXAMPLES_DIRECTORY
      : EXAMPLES_DIRECTORY + loaded.example.program.replace(/\.rls$/, "") + "/";
  const editorFiles: ModelText[] = useMemo(
    () =>
      files.map((file) => ({
        uri: directory + file.resource,
        text: file.text,
        language: isModuleFile(file.resource) ? "nemo" : "plaintext",
      })),
    [files, directory],
  );

  const previous: ListedExample | undefined = listedExamples[current.index - 1];
  const next: ListedExample | undefined = listedExamples[current.index + 1];

  return (
    <Row>
      <Col md={4}>
        <ExampleList
          current={current}
          onSelect={select}
          openGroups={openGroups}
          onToggleGroup={toggleGroup}
        />
      </Col>
      <Col md={8}>
        <div className="examples-preview-header">
          <div className="examples-preview-title">
            <h5>{titleOf(current)}</h5>
            <p>
              {currentExample.summary}
              {currentExample.online && (
                <span className="examples-preview-note">
                  <i className="bi-globe2" aria-hidden="true" /> {t("online")}
                </span>
              )}
            </p>
          </div>
          <ButtonGroup size="sm" className="examples-preview-steps">
            <Button
              variant="outline-secondary"
              disabled={previous === undefined}
              title={previous === undefined ? undefined : titleOf(previous)}
              onClick={() => previous !== undefined && select(previous)}
            >
              <i className="bi-chevron-left" aria-hidden="true" />{" "}
              {t("previous")}
            </Button>
            <Button
              variant="outline-secondary"
              disabled={next === undefined}
              title={next === undefined ? undefined : titleOf(next)}
              onClick={() => next !== undefined && select(next)}
            >
              {t("next")} <i className="bi-chevron-right" aria-hidden="true" />
            </Button>
          </ButtonGroup>
        </div>
        <div className="examples-editor-container">
          {files.length > 1 && (
            <EditorTabs
              tabs={files.map((file, index) => ({
                id: file.resource,
                label: index === 0 ? t("program") : file.resource,
                icon: fileIconOf(file.resource),
                title: index === 0 ? undefined : fileTooltip(file.resource),
              }))}
              activeId={currentResource}
              onSelect={setCurrentResource}
            />
          )}
          <div className="examples-editor">
            <ReadOnlyEditor
              darkMode={darkPreferred}
              files={editorFiles}
              activeUri={
                files.length === 0 ? undefined : directory + currentResource
              }
            />
          </div>
        </div>
      </Col>
    </Row>
  );
}
