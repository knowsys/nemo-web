import { useTranslation } from "react-i18next";
import { links } from "../links";
import { useAppSelector } from "../../store";
import { selectDarkMode } from "../../store/preferences/selectors/selectDarkMode";
import logoICCL from "./logoICCL.svg";
import logoICCLInverted from "./logoICCLInverted.svg";
import logoTUDresden from "./logoTUDresden.svg";
import logoTUDresdenWhite from "./logoTUDresdenWhite.svg";
import "./Footer.css";
import { Link } from "../link/Link";

/**
 * Application footer containing additional links and attribution, in one slim row
 */
export function Footer() {
  const { t } = useTranslation("footer");

  const darkMode = useAppSelector(selectDarkMode);

  return (
    <footer className="footer border-top">
      <div className="footer-logos">
        <Link href={links.homepageTUDresden}>
          <img
            src={darkMode ? logoTUDresdenWhite : logoTUDresden}
            alt="TU Dresden"
            className="footer-logo footer-logo-tu-dresden"
          />
        </Link>
        <Link href={links.homepageICCL}>
          <img
            src={darkMode ? logoICCLInverted : logoICCL}
            alt="International Center For Computational Logic"
            className="footer-logo"
          />
        </Link>
      </div>
      <div className="footer-text">
        <span>Made with ❤️ in Dresden.</span>
        <a href={links.legalNoticeICCL}>Legal notice (Impressum)</a>
        <a href="3rd-party-licenses.txt">{t("thirdPartyLicenses")}</a>
      </div>
    </footer>
  );
}
