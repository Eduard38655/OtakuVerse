import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { searchMangas, type MangaCategory } from "../../api/manga.api";
import { searchSeries } from "../../api/series.api";
import { useAdultAccess } from "./AdultAccessContext";
import type { Manga } from "../../interfaces/manga.interface";
import type { Series } from "../../interfaces/Series.interface";

const themes = [
  { id: "dark-anime", label: "themeDarkAnime" },
  { id: "sakura-night", label: "themeSakuraNight" },
  { id: "ocean-blue", label: "themeOceanBlue" },
  { id: "paper-manga", label: "themePaperManga" },
] as const;
type ThemeId = (typeof themes)[number]["id"];

function isThemeId(value: string | null): value is ThemeId {
  return themes.some((theme) => theme.id === value);
}

function getSavedTheme(): ThemeId {
  const savedTheme = window.localStorage.getItem("otakuverse-theme");
  return isThemeId(savedTheme) ? savedTheme : "dark-anime";
}

interface SearchResult {
  id: string;
  title: string;
  image?: string | null;
  category: string;
  to: string;
}

interface SearchState {
  results: SearchResult[];
  error: string | null;
}

function getMangaCategory(manga: Manga): MangaCategory {
  const language = manga.originalLanguage?.toLowerCase();
  if (language === "ko" || language === "kr") return "manhwa";
  if (language === "zh" || language === "cn") return "manhua";
  if (language === "en") return "comics";
  return "manga";
}

function getSeriesTitle(series: Series, language: string) {
  if (language.startsWith("ja")) {
    return series.title.native ?? series.title.romaji ?? series.title.english;
  }
  if (language.startsWith("en")) {
    return series.title.english ?? series.title.romaji ?? series.title.native;
  }
  return series.title.romaji ?? series.title.english ?? series.title.native;
}

function errorMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

function SearchBar({
  sidebarOpen,
  onToggleSidebar,
}: {
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}) {
  const { t, i18n } = useTranslation();
  const adultAccessConfirmed = useAdultAccess();
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<ThemeId>(getSavedTheme);
  const [searchState, setSearchState] = useState<SearchState>({
    results: [],
    error: null,
  });
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const language = i18n.resolvedLanguage ?? "en";
  const trimmedQuery = query.trim();

  const openSearchDialog = () => {
    dialogRef.current?.showModal();
  };

  const closeSearchDialog = () => {
    dialogRef.current?.close();
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("otakuverse-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (trimmedQuery.length < 2) return;

    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setSearchState({ results: [], error: null });

      const tasks: Promise<SearchResult[]>[] = [
        searchSeries(trimmedQuery, 1, 50).then((page) =>
          page.results.map((series) => {
            const title =
              getSeriesTitle(series, language) ?? `Series ${series.id}`;
            return {
              id: `anime-${series.id}`,
              title,
              image: series.coverImage?.extraLarge ?? series.coverImage?.large,
              category: "animeSeries",
              to: `/animes/${encodeURIComponent(title)}/series/${series.id}`,
            };
          }),
        ),
        searchMangas(trimmedQuery, 1, 100, adultAccessConfirmed).then((mangas) =>
          mangas.map((manga) => {
            const category = manga.is18plus
              ? "adult"
              : getMangaCategory(manga);
            return {
              id: `manga-${manga._id}`,
              title: manga.title,
              image: manga.thumbnail,
              category:
                category === "adult" ? "adultCategory" : category,
              to: `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`,
            };
          }),
        ),
      ];

      const resultsBySource: SearchResult[][] = tasks.map(() => []);
      const errors: string[] = [];
      void Promise.all(
        tasks.map(async (task, index) => {
          try {
            resultsBySource[index] = await task;
          } catch (cause) {
            errors.push(errorMessage(cause, t("unknownError")));
          }

          if (active) {
            setSearchState({
              results: resultsBySource.flat(),
              error:
                errors.length > 0
                  ? t("searchPartialError", { detail: errors.join("; ") })
                  : null,
            });
          }
        }),
      ).then(() => {
        if (active) setLoading(false);
      });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [adultAccessConfirmed, language, t, trimmedQuery]);

  return (
    <div className="aetheria-topbar border-b border-white/10 px-6 py-3 max-[760px]:px-3">
      <button
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-[var(--app-background)] text-lg text-[var(--app-text)] transition hover:border-[var(--app-primary)] hover:text-[var(--app-primary)]"
        type="button"
        aria-label={sidebarOpen ? t("closeSidebar") : t("openSidebar")}
        aria-expanded={sidebarOpen}
        onClick={onToggleSidebar}
      >
        <svg
          className="h-5 w-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {sidebarOpen ? (
            <path d="m6 6 12 12M18 6 6 18" />
          ) : (
            <path d="M4 6h16M4 12h16M4 18h16" />
          )}
        </svg>
      </button>
      <div className="aetheria-topbar__settings">
        <label className="aetheria-topbar__setting">
          <svg
            className="aetheria-topbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
          </svg>
          <span>{t("appLanguage")}</span>
          <select
            value={i18n.resolvedLanguage?.startsWith("es") ? "es" : "en"}
            onChange={(event) => void i18n.changeLanguage(event.target.value)}
            aria-label={t("appLanguage")}
          >
            <option value="es">{t("spanish")}</option>
            <option value="en">{t("english")}</option>
          </select>
        </label>
        <label className="aetheria-topbar__setting" title={t("appearanceSettings")}>
          <svg
            className="aetheria-topbar__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 3a9 9 0 0 0 0 18h1.25a1.75 1.75 0 0 0 0-3.5h-.75a1.75 1.75 0 0 1 0-3.5H15a6 6 0 0 0 6-6C21 5.57 17.97 3 12 3Z" />
            <circle cx="7.5" cy="10.5" r=".75" fill="currentColor" stroke="none" />
            <circle cx="10" cy="7" r=".75" fill="currentColor" stroke="none" />
            <circle cx="14.5" cy="6.75" r=".75" fill="currentColor" stroke="none" />
          </svg>
          <select
            value={theme}
            onChange={(event) =>
              setTheme(
                isThemeId(event.target.value) ? event.target.value : "dark-anime",
              )
            }
            aria-label={t("appearanceSettings")}
          >
            {themes.map((option) => (
              <option key={option.id} value={option.id}>
                {t(option.label)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        className="aetheria-topbar__search-button"
        type="button"
        aria-label={t("searchPlaceholder")}
        title={t("searchPlaceholder")}
        onClick={openSearchDialog}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
      <dialog
        ref={dialogRef}
        className="global-search-dialog"
        aria-label={t("searchResults")}
        onClick={(event) => {
          if (event.target === dialogRef.current) closeSearchDialog();
        }}
      >
        <div className="global-search-dialog__panel">
          <div className="global-search-dialog__header">
            <h2>{t("searchResults")}</h2>
            <button
              className="global-search-dialog__close"
              type="button"
              aria-label={t("closeSidebar")}
              onClick={closeSearchDialog}
            >
              ×
            </button>
          </div>
          <form
            className="global-search-dialog__form"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <label htmlFor="content-search">
              <span className="sr-only">{t("searchPlaceholder")}</span>
              <input
                id="content-search"
                type="search"
                value={query}
                autoComplete="off"
                placeholder={t("searchPlaceholder")}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setLoading(false);
                  setSearchState({ results: [], error: null });
                }}
              />
            </label>
          </form>
          <div
            id="content-search-results"
            className="global-search-dialog__results"
            aria-live="polite"
          >
            {loading && (
              <p className="global-search-dialog__message">{t("searching")}</p>
            )}
            {searchState.error && (
              <p className="global-search-dialog__message" role="alert">
                {searchState.error}
              </p>
            )}
            {!loading &&
              !searchState.error &&
              trimmedQuery.length >= 2 &&
              searchState.results.length === 0 && (
                <p className="global-search-dialog__message">
                  {t("searchNoResults")}
                </p>
              )}
            {searchState.results.map((result) => (
              <Link
                key={result.id}
                className="global-search-dialog__result"
                to={result.to}
                onClick={closeSearchDialog}
              >
                {result.image ? (
                  <img src={result.image} alt="" loading="lazy" />
                ) : (
                  <span className="global-search-dialog__placeholder">◈</span>
                )}
                <span>
                  <strong>{result.title}</strong>
                  <small>{t(result.category)}</small>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}

export default SearchBar;
