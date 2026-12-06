import "./Examples.css";
import { useEffect, useMemo, useState } from "react";
import { Badge, Col, ListGroup, Row } from "react-bootstrap";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "../../store";
import { selectDarkMode } from "../../store/preferences/selectors/selectDarkMode";
import { ReadOnlyEditor } from "../editor/ReadOnlyEditor";
import {
  Example,
  exampleGroups,
  urlOfExampleFile,
} from "./files/listOfExamples";
import {
  InputFile,
  textInputFile,
} from "../../InputFilesContext/InputFilesContext";
import { moduleNameOf } from "../../moduleNameOf";
import { usageOf } from "../../usageOf";
import { EditorTabs } from "../editor/EditorTabs";
import { fileIconOf } from "../editor/fileIconOf";
import type { ModelText } from "../editor/createMonacoEditor";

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
      const response = await fetch(urlOfExampleFile(path));
      return {
        resource: index === 0 ? PROGRAM_RESOURCE : path.slice(directory.length),
        text: await response.text(),
      };
    }),
  );
}

export function Examples({ onExampleChange }: ExamplesProps) {
  const { t } = useTranslation("examples");

  const [currentExample, setCurrentExample] = useState(
    exampleGroups[0].examples[0],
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
        inputs: inputs.map(({ resource, text }) =>
          textInputFile(resource, text),
        ),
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

  // Each example has a directory of its own, so that its files open fresh. Its input files
  // come first, so that the language server resolves `@use` in the program to its modules.
  const directory =
    loaded === undefined
      ? EXAMPLES_DIRECTORY
      : EXAMPLES_DIRECTORY + loaded.example.program.replace(/\.rls$/, "") + "/";
  const editorFiles: ModelText[] = useMemo(
    () =>
      [...files.slice(1), ...files.slice(0, 1)].map((file) => ({
        uri: directory + file.resource,
        text: file.text,
        language:
          moduleNameOf(file.resource) !== undefined ? "nemo" : "plaintext",
      })),
    [files, directory],
  );

  return (
    <Row>
      <Col md={4} className="examples-list">
        <p className="text-muted">{t("introduction")}</p>
        {exampleGroups.map((group) => (
          <section key={group.name} className="mb-3">
            <h6 className="examples-group-name">
              {group.name}
              {group.isNew && (
                <Badge bg="info" className="ms-2">
                  {t("newBadge")}
                </Badge>
              )}
            </h6>
            <ListGroup>
              {group.examples.map((example) => (
                <ListGroup.Item
                  key={example.program}
                  action
                  active={example === currentExample}
                  onClick={() => {
                    setCurrentExample(example);
                  }}
                >
                  {example.name}
                </ListGroup.Item>
              ))}
            </ListGroup>
          </section>
        ))}
      </Col>
      <Col md={8}>
        {files.length > 1 && (
          <p className="text-muted">{t("inputFilesNote")}</p>
        )}
        <div className="examples-editor-container">
          {files.length > 1 && (
            <EditorTabs
              tabs={files.map((file, index) => ({
                id: file.resource,
                label: index === 0 ? t("program") : file.resource,
                icon: fileIconOf(file.resource),
                title: index === 0 ? undefined : usageOf(file.resource),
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
