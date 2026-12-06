import { Suspense } from "react";
import { Spinner } from "react-bootstrap";
import { NavigationBar } from "./navigationBar/NavigationBar";
import { Footer } from "./footer/Footer";
import { Workspace } from "./workspace/Workspace";

export function DefaultSpinner() {
  return (
    <>
      <div className="d-flex justify-content-center">
        <div className="spinner-border" role="status">
          <span className="visually-hidden">
            <Spinner />
          </span>
        </div>
      </div>
    </>
  );
}

export interface AppProps {
  /** Whether the page opened with a link it could not read */
  isLinkDamaged: boolean;
}

export function App({ isLinkDamaged }: AppProps) {
  return (
    <>
      <Suspense fallback={<DefaultSpinner />}>
        <div className="app-frame">
          <NavigationBar />
          <Workspace isLinkDamaged={isLinkDamaged} />
        </div>
        <Footer />
      </Suspense>
    </>
  );
}
