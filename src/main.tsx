import React from "react";
import { createRoot } from "react-dom/client";
import { nanoid } from "nanoid";
import "bootstrap/dist/css/bootstrap.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import { App } from "./components/App";
import { Provider } from "react-redux";
import { createStore } from "./store";
import { programInfoSlice } from "./store/programInfo";
import { NemoSessionIdContext } from "./nemoSessionIdContext";
import { NemoWorkerProvider } from "./NemoWorkerContext/NemoWorkerContextProvider";
import { InputFilesProvider } from "./InputFilesContext/InputFilesContextProvider";
import {
  InputFile,
  textInputFile,
} from "./InputFilesContext/InputFilesContext";
import { decodeWorkspace } from "./components/workspace/link/workspaceLink";
import "./i18n/i18n";

const store = createStore();
console.info("[Redux] Created store: ", store);

store.subscribe(() => console.info("[Redux] Store action dispatched"));

// Create a unique id for this Nemo tab for interaction with Nev.
const nemoSessionId = nanoid();

/**
 * Renders the app, with the workspace of the link the page opened with
 */
async function start() {
  let initialInputs: InputFile[] = [];
  let isLinkDamaged = false;
  try {
    const workspace = await decodeWorkspace(window.location.hash.slice(1));
    if (workspace !== undefined) {
      if (workspace.program !== "") {
        store.dispatch(
          programInfoSlice.actions.setProgramText(workspace.program),
        );
      }
      initialInputs = workspace.files.map(({ name, text }) =>
        textInputFile(name, text),
      );
    }
  } catch (error) {
    console.warn("[main] Cannot read the workspace of the link", error);
    isLinkDamaged = true;
  }

  createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <NemoSessionIdContext.Provider value={nemoSessionId}>
        <NemoWorkerProvider>
          <InputFilesProvider initialInputs={initialInputs}>
            <Provider store={store}>
              <App isLinkDamaged={isLinkDamaged} />
            </Provider>
          </InputFilesProvider>
        </NemoWorkerProvider>
      </NemoSessionIdContext.Provider>
    </React.StrictMode>,
  );
}

start();
