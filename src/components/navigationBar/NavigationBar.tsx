import { Navbar, Container, Nav, NavDropdown } from "react-bootstrap";
import "./NavigationBar.css";
import { useTranslation } from "react-i18next";
import { useAppSelector } from "../../store";
import { selectDarkMode } from "../../store/preferences/selectors/selectDarkMode";
import { links } from "../links";
import { useEffect, useState } from "react";
import { createNemoWorker } from "../../nemoWorker/NemoWorker";
import logoNemo from "./nemo-logo-rusty-one-line.svg";
import logoNemoBright from "./nemo-logo-rusty-bright-one-line.svg";
import { Icon } from "../Icon";
import { DarkModeSwitch } from "./DarkModeSwitch";
import { ShowExamplesButton } from "./ShowExamplesButton";

let nemoVersionPromise: Promise<string | undefined> | undefined;

/**
 * Asks a worker of its own for the version of Nemo, once for the page, and stops it then:
 * each worker holds an instance of the Nemo WebAssembly module
 */
function fetchNemoVersion() {
  nemoVersionPromise ??= (async () => {
    const worker = await createNemoWorker(() => {});
    try {
      return await worker.getNemoVersion();
    } finally {
      worker.stop();
    }
  })();
  return nemoVersionPromise;
}

export function NavigationBar() {
  const { t } = useTranslation("navigationBar");

  const [nemoVersion, setNemoVersion] = useState<string | undefined>();

  const darkMode = useAppSelector(selectDarkMode);

  useEffect(() => {
    let isCleanedUp = false;
    fetchNemoVersion().then(
      (version) => {
        if (!isCleanedUp && version !== undefined) {
          setNemoVersion("v" + version);
        }
      },
      (error) =>
        console.warn("[NavigationBar] Cannot read the Nemo version", error),
    );
    return () => {
      isCleanedUp = true;
    };
  }, []);

  return (
    <Navbar
      variant="light"
      expand="md"
      className="navigation-bar border-bottom"
    >
      <Container fluid>
        <Navbar.Brand href="./" target="_blank">
          <img
            src={darkMode ? logoNemoBright : logoNemo}
            alt="Nemo - Graph Rule Engine"
            title="Nemo - Graph Rule Engine"
            className="logo-nemo"
          />
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="navigation-bar-nav" />
        <Navbar.Collapse id="navigation-bar-nav">
          <Nav
            className="me-auto"
            activeKey="NONE_WE_DO_NOT_WANT_ACTIVE_HIGHLIGHTING"
          >
            <ShowExamplesButton />
            <NavDropdown
              title={
                <>
                  <Icon name="question-circle" /> Help
                </>
              }
              id="nav-dropdown"
            >
              <NavDropdown.Item href={links.documentation} target="_blank">
                {t("documentation")}
              </NavDropdown.Item>
              <NavDropdown.Item href={links.sourceCodeNemo} target="_blank">
                {t("sourceCodeNemo")}
              </NavDropdown.Item>
              <NavDropdown.Divider />
              <NavDropdown.Item href={links.feedback} target="_blank">
                {t("common:giveFeedback")}
              </NavDropdown.Item>
            </NavDropdown>
          </Nav>
          <Navbar.Text className="navigation-bar-version">
            <span>{nemoVersion}</span>{" "}
            <a
              href={links.sourceCodeNemo}
              target="_blank"
              style={{ color: "inherit", cursor: "pointer" }}
            >
              <Icon name="github" />
            </a>
          </Navbar.Text>
          <DarkModeSwitch />
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
