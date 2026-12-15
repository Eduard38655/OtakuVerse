import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { searchMangas, type MangaCategory } from "../../api/manga.api";
import { searchMovies } from "../../api/movie.api";
import { searchSeries } from "../../api/series.api";
import type { Manga } from "../../interfaces/manga.interface";
import type { Series } from "../../interfaces/Series.interface";

const searchTypes = [
  "all",
  "anime",
  "manga",
  "manhwa",
  "manhua",
  "comics",
  "movies",
] as const;
type SearchType = (typeof searchTypes)[number];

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

function SearchBar() {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [searchState, setSearchState] = useState<SearchState>({
    results: [],
    error: null,
  });
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const language = i18n.resolvedLanguage ?? "en";
  const trimmedQuery = query.trim();

  useEffect(() => {
    if (trimmedQuery.length < 2) return;

    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setSearchState({ results: [], error: null });

      const tasks: Promise<SearchResult[]>[] = [];
      if (type === "all" || type === "anime") {
        tasks.push(
          searchSeries(trimmedQuery, 1, 5).then((page) =>
            page.results.map((series) => {
              const title = getSeriesTitle(series, language) ?? `Series ${series.id}`;
              return {
                id: `anime-${series.id}`,
                title,
                image: series.coverImage?.extraLarge ?? series.coverImage?.large,
                category: "animeSeries",
                to: `/animes/${encodeURIComponent(title)}/series/${series.id}`,
              };
            }),
          ),
        );
      }

      if (
        type === "all" ||
        type === "manga" ||
        type === "manhwa" ||
        type === "manhua" ||
        type === "comics"
      ) {
        tasks.push(
          searchMangas(trimmedQuery, 1, 100).then((mangas) =>
            mangas
              .filter(
                (manga) =>
                  type === "all" || getMangaCategory(manga) === type,
              )
              .slice(0, 5)
              .map((manga) => {
                const category = getMangaCategory(manga);
                return {
                  id: `manga-${manga._id}`,
                  title: manga.title,
                  image: manga.thumbnail,
                  category,
                  to: `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`,
                };
              }),
          ),
        );
      }

      if (type === "all" || type === "movies") {
        tasks.push(
          searchMovies(trimmedQuery).then((movies) =>
            movies.map((movie) => ({
              id: `movie-${movie.id}`,
              title: movie.title,
              image:
                movie.coverImage?.extraLarge ?? movie.coverImage?.large,
              category: "movies",
              to: `/peliculas/${movie.id}`,
            })),
          ),
        );
      }

      void Promise.allSettled(tasks).then((settled) => {
        if (!active) return;
        const results = settled.flatMap((result) =>
          result.status === "fulfilled" ? result.value : [],
        );
        const errors = settled
          .filter(
            (result): result is PromiseRejectedResult =>
              result.status === "rejected",
          )
          .map((result) => errorMessage(result.reason, t("unknownError")));
        setSearchState({
          results: results.slice(0, 15),
          error:
            errors.length > 0
              ? t("searchPartialError", { detail: errors.join("; ") })
              : null,
        });
        setLoading(false);
      });
    }, 300);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [language, t, trimmedQuery, type]);

  return (
    <div className="border-b border-white/10 bg-[var(--app-surface)]/95 px-6 py-3 shadow-lg backdrop-blur max-[760px]:px-3">
      <form
        className="relative mx-auto flex max-w-5xl gap-2"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        <label className="sr-only" htmlFor="content-search-type">
          {t("searchCategory")}
        </label>
        <select
          id="content-search-type"
          className="max-w-36 rounded-xl border border-white/15 bg-[var(--app-background)] px-3 py-2 text-sm text-[var(--app-text)] outline-none focus:border-[var(--app-primary)]"
          value={type}
          onChange={(event) => {
            setType(event.target.value as SearchType);
            setLoading(false);
            setSearchState({ results: [], error: null });
          }}
        >
          {searchTypes.map((option) => (
            <option key={option} value={option}>
              {t(`searchType_${option}`)}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="content-search">
          {t("searchPlaceholder")}
        </label>
        <input
          id="content-search"
          className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[var(--app-background)] px-4 py-2 text-[var(--app-text)] outline-none placeholder:text-[var(--app-muted)] focus:border-[var(--app-primary)] focus:ring-2 focus:ring-[var(--app-primary)]/25"
          type="search"
          placeholder={t("searchPlaceholder")}
          value={query}
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open && trimmedQuery.length >= 2}
          aria-controls="content-search-results"
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setLoading(false);
            setSearchState({ results: [], error: null });
            setOpen(true);
          }}
        />
        <button
          className="rounded-xl bg-[var(--app-primary)] px-4 py-2 font-semibold text-white transition hover:brightness-110"
          type="submit"
        >
          {t("searchButton")}
        </button>
        {open && trimmedQuery.length >= 2 && (
          <div
            id="content-search-results"
            className="absolute left-0 right-0 top-full z-40 mt-2 max-h-[70vh] overflow-y-auto rounded-2xl border border-white/10 bg-[var(--app-surface)] p-2 shadow-2xl"
            role="listbox"
            aria-label={t("searchResults")}
          >
            {loading && (
              <p className="px-3 py-2 text-sm text-[var(--app-muted)]">
                {t("searching")}
              </p>
            )}
            {searchState.error && (
              <p className="px-3 py-2 text-sm text-[var(--app-secondary)]" role="alert">
                {searchState.error}
              </p>
            )}
            {!loading &&
              !searchState.error &&
              searchState.results.length === 0 && (
                <p className="px-3 py-2 text-sm text-[var(--app-muted)]">
                  {t("searchNoResults")}
                </p>
              )}
            {searchState.results.map((result) => (
              <Link
                key={result.id}
                className="flex items-center gap-3 rounded-xl p-2 text-[var(--app-text)] no-underline transition hover:bg-white/10"
                to={result.to}
                role="option"
                onClick={() => setOpen(false)}
              >
                {result.image ? (
                  <img
                    className="h-14 w-10 shrink-0 rounded-md object-cover"
                    src={result.image}
                    alt=""
                    loading="lazy"
                  />
                ) : (
                  <span className="grid h-14 w-10 shrink-0 place-items-center rounded-md bg-white/10">
                    ◈
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-medium">{result.title}</span>
                  <span className="block text-xs capitalize text-[var(--app-muted)]">
                    {t(result.category)}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}

export default SearchBar;
