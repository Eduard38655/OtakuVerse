import {
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { AdultAccessContext } from "./AdultAccessContext";

const ACCESS_KEY = "aetheria-adult-confirmed";

function initialAdultAccess() {
  try {
    return {
      confirmed: window.sessionStorage.getItem(ACCESS_KEY) === "true",
      storageError: false,
    };
  } catch {
    return { confirmed: false, storageError: true };
  }
}

export function AdultAccessProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialAdultAccess);

  function confirm() {
    let storageError = false;
    try {
      window.sessionStorage.setItem(ACCESS_KEY, "true");
    } catch {
      storageError = true;
    }
    setState((current) => ({
      confirmed: true,
      storageError: current.storageError || storageError,
    }));
  }

  return (
    <AdultAccessContext.Provider
      value={{ ...state, confirm }}
    >
      {children}
    </AdultAccessContext.Provider>
  );
}

export function AdultGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const access = useContext(AdultAccessContext);
  if (!access) {
    throw new Error("AdultGate must be rendered inside AdultAccessProvider");
  }

  if (access.confirmed) {
    return (
      <>
        {access.storageError && (
          <p className="adult-gate__notice" role="status">
            {t("adultSessionWarning")}
          </p>
        )}
        {children}
      </>
    );
  }

  return (
    <main className="page-shell adult-gate">
      <section className="adult-gate__panel" aria-labelledby="adult-gate-title">
        <p className="adult-gate__label">18+</p>
        <h1 id="adult-gate-title">{t("adultGateTitle")}</h1>
        <p>{t("adultGateDescription")}</p>
        <p className="adult-gate__disclaimer">{t("adultGateDisclaimer")}</p>
        <div className="adult-gate__actions">
          <button type="button" onClick={access.confirm}>
            {t("adultConfirm")}
          </button>
          <Link to="/">{t("adultLeave")}</Link>
        </div>
      </section>
    </main>
  );
}

export function AdultRouteGuard({ children }: { children: ReactNode }) {
  const [searchParams] = useSearchParams();
  return searchParams.get("type") === "adult" ? (
    <AdultGate>{children}</AdultGate>
  ) : (
    children
  );
}
