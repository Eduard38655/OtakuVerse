import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  getFilteredSeries,
  getPopularSeries,
  getRecentSeries,
  getSeriesRecommendations,
} from "../../api/series.api";
import type {
  Series as SeriesItem,
  SeriesEpisodeAudio,
  SeriesPage,
  SeriesRecommendation,
} from "../../interfaces/Series.interface";
import Carousel from "../Commun/Carousel";
import MediaCard from "../Commun/MediaCard";
import { RecentSeriesPublications } from "../Commun/RecentPublications";

const pageSize = 24;
const popularSize = 30;
const knownGenres = [
  "Action",
  "Adventure",
  "Comedy",
  "Drama",
  "Fantasy",
  "Horror",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
];
const knownTags = ["Martial Arts", "Reincarnation"];

interface SeriesFilterOption {
  kind: "genre" | "tag";
  value: string;
}

const EMPTY_FILTER_OPTIONS: SeriesFilterOption[] = [];

function getSeriesTitle(series: SeriesItem, language: string): string {
  const { title } = series;

  if (language.startsWith("ja")) {
    return title.native ?? title.romaji ?? title.english ?? `Series ${series.id}`;
  }

  if (language.startsWith("en")) {
    return title.english ?? title.romaji ?? title.native ?? `Series ${series.id}`;
  }

  return title.romaji ?? title.english ?? title.native ?? `Series ${series.id}`;
}

function getPageNumbers(currentPage: number, totalPages: number) {
  const count = Math.min(5, totalPages);
  const start = Math.min(
    Math.max(1, currentPage - 2),
    Math.max(1, totalPages - count + 1),
  );
  return Array.from({ length: count }, (_, index) => start + index);
}

function makeFilterOptions(series: SeriesItem[]): SeriesFilterOption[] {
  const genres = new Set([
    ...knownGenres,
    ...series.flatMap((item) => item.genres ?? []),
  ]);
  const tags = new Set([
    ...knownTags,
    ...series.flatMap((item) =>
      (item.tags ?? [])
        .filter((tag) => !tag.isMediaSpoiler)
        .map((tag) => tag.name),
    ),
  ]);

  return [
    ...[...genres].sort().map((value) => ({ kind: "genre" as const, value })),
    ...[...tags].sort().map((value) => ({ kind: "tag" as const, value })),
  ];
}

function getFilterLabel(option: SeriesFilterOption) {
  return option.value;
}

function getRecommendationSeries(item: SeriesRecommendation) {
  return item.mediaRecommendation;
}

function Series() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? "en";
  const [discoveryState, setDiscoveryState] = useState<{
    popular: SeriesItem[];
    options: SeriesFilterOption[];
    error: string | null;
  } | null>(null);
  const [recommendationState, setRecommendationState] = useState<{
    seedId: number;
    items: SeriesRecommendation[];
    error: string | null;
  } | null>(null);
  const [recentState, setRecentState] = useState<{
    series: SeriesItem[];
    error: string | null;
  } | null>(null);
  const [showCatalog, setShowCatalog] = useState(false);
  const [selectedAudio, setSelectedAudio] = useState<SeriesEpisodeAudio | "">("");
  const [availableAudioById, setAvailableAudioById] = useState<
    Record<number, SeriesEpisodeAudio[]>
  >({});
  const [selectedFilter, setSelectedFilter] = useState("");
  const [page, setPage] = useState(1);
  const [catalogState, setCatalogState] = useState<{
    key: string;
    page: SeriesPage | null;
    error: string | null;
  } | null>(null);
  const filterOptions = discoveryState?.options ?? EMPTY_FILTER_OPTIONS;
  const popularSeries = discoveryState?.popular ?? [];
  const popularLoading = discoveryState === null;
  const popularError = discoveryState?.error ?? null;
  const seedId = popularSeries[0]?.id;
  const recommendedSeries =
    seedId !== undefined && recommendationState?.seedId === seedId
      ? recommendationState.items
      : [];
  const recommendationsError =
    seedId !== undefined && recommendationState?.seedId === seedId
      ? recommendationState.error
      : null;
  const recommendationsLoading =
    popularLoading ||
    (seedId !== undefined && recommendationState?.seedId !== seedId);
  const recentSeries = recentState?.series ?? [];
  const recentLoading = recentState === null;
  const recentError = recentState?.error ?? null;
  const catalogKey = showCatalog ? `${page}:${selectedFilter}` : null;
  const catalogPage =
    catalogKey && catalogState?.key === catalogKey ? catalogState.page : null;
  const catalogError =
    catalogKey && catalogState?.key === catalogKey ? catalogState.error : null;
  const catalogLoading =
    catalogKey !== null && catalogState?.key !== catalogKey;
  const reportAvailableAudio = useCallback(
    (seriesId: number, audioTypes: SeriesEpisodeAudio[]) => {
      setAvailableAudioById((current) => {
        const previous = current[seriesId];
        if (
          previous &&
          previous.length === audioTypes.length &&
          previous.every((audio) => audioTypes.includes(audio))
        ) {
          return current;
        }
        return { ...current, [seriesId]: audioTypes };
      });
    },
    [],
  );
  const availableAudio = useMemo(
    () =>
      [
        ...new Set(
          Object.values(availableAudioById).flatMap((audioTypes) => audioTypes),
        ),
      ].sort(),
    [availableAudioById],
  );
  const visibleCatalogSeries = (catalogPage?.results ?? []).filter(
    (series) =>
      !selectedAudio ||
      availableAudioById[series.id] === undefined ||
      availableAudioById[series.id].includes(selectedAudio),
  );

  useEffect(() => {
    let active = true;
    const unknownError = t("unknownError");

    getRecentSeries(1, 8)
      .then((result) => {
        if (active) setRecentState({ series: result.results, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setRecentState({
            series: [],
            error: cause instanceof Error ? cause.message : unknownError,
          });
        }
      });

    async function loadPopularAndRecommendations() {
      try {
        const popularPage = await getPopularSeries(1, popularSize);
        if (!active) return;

        const popular = popularPage.results.slice(0, 8);
        setDiscoveryState({
          popular,
          options: makeFilterOptions(popularPage.results),
          error: null,
        });

        const seed = popular[0];
        if (!seed) return;

        try {
          const result = await getSeriesRecommendations(seed.id, 1, 8);
          if (active) {
            setRecommendationState({
              seedId: seed.id,
              items: result.recommendations,
              error: null,
            });
          }
        } catch (cause: unknown) {
          if (active) {
            setRecommendationState({
              seedId: seed.id,
              items: [],
              error: cause instanceof Error ? cause.message : unknownError,
            });
          }
        }
      } catch (cause: unknown) {
        if (active) {
          const detail =
            cause instanceof Error ? cause.message : unknownError;
          setDiscoveryState({
            popular: [],
            options: [],
            error: detail,
          });
        }
      }
    }

    void loadPopularAndRecommendations();

    return () => {
      active = false;
    };
  }, [t]);

  useEffect(() => {
    if (!catalogKey) return;
    let active = true;
    const option = filterOptions.find(
      (item) => `${item.kind}:${item.value}` === selectedFilter,
    );

    getFilteredSeries(page, pageSize, {
      genre: option?.kind === "genre" ? option.value : undefined,
      tag: option?.kind === "tag" ? option.value : undefined,
    })
      .then((result) => {
        if (active) setCatalogState({ key: catalogKey, page: result, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setCatalogState({
            key: catalogKey,
            page: null,
            error:
              cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [catalogKey, filterOptions, page, selectedFilter, t]);

  const totalPages = catalogPage
    ? Math.ceil(catalogPage.total / catalogPage.perPage)
    : 0;
  const pageNumbers = getPageNumbers(page, totalPages);

  const renderSeriesCard = (series: SeriesItem, coverOnly = false) => {
    const title = getSeriesTitle(series, language);
    const cover = series.coverImage?.extraLarge ?? series.coverImage?.large;

    return (
      <MediaCard
        key={series.id}
        title={title}
        image={cover}
        posterOnly={coverOnly}
        to={`/animes/${encodeURIComponent(title)}/series/${series.id}`}
      >
        {coverOnly ? null : (
          <>
        <p className="media-card__metadata">
          {series.format}
          {series.countryOfOrigin && ` · ${series.countryOfOrigin}`}
          {series.status && ` · ${series.status}`}
        </p>
        {series.description && (
          <p className="media-card__description">
            {series.description
              .replace(/<br\s*\/?>/gi, " ")
              .replace(/<[^>]*>/g, " ")
              .replace(/\s+/g, " ")
              .trim()}
          </p>
        )}
        {series.genres && series.genres.length > 0 && (
          <div className="media-card__genres">
            {series.genres.slice(0, 4).map((genre) => (
              <span key={genre}>{genre}</span>
            ))}
          </div>
        )}
        {series.episodes != null ? (
          <p className="media-card__metadata">
            {t("episodeCount", { count: series.episodes })}
          </p>
        ) : (
          series.nextAiringEpisode && (
            <p className="media-card__metadata">
              {t("nextEpisode", {
                episode: series.nextAiringEpisode.episode,
              })}
            </p>
          )
        )}
        {series.seasonYear && (
          <p className="media-card__metadata">{series.seasonYear}</p>
        )}
        {series.averageScore != null && (
          <p className="media-card__metadata">
            {t("score")}: {series.averageScore}%
          </p>
        )}
        {series.updatedAt != null && series.updatedAt > 0 && (
          <p className="media-card__metadata">
            {t("lastUpdated")}:{" "}
            {new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(
              new Date(series.updatedAt * 1000),
            )}
          </p>
        )}
        <RecentSeriesPublications
          seriesId={series.id}
          title={title}
          language={language}
          onAudioAvailable={reportAvailableAudio}
        />
          </>
        )}
      </MediaCard>
    );
  };

  return (
    <main className="media-catalog">
      {!showCatalog ? (
        <>
          <header className="media-catalog__header">
            <h1>{t("animeSeries")}</h1>
          </header>
          <section className="media-catalog__section">
            <h2>{t("popularContent", { category: t("animeSeries") })}</h2>
            {popularLoading && <p>{t("loadingSeries")}</p>}
            {popularError && (
              <p role="alert">{t("catalogLoadError", { detail: popularError })}</p>
            )}
            {!popularLoading && !popularError && popularSeries.length === 0 && (
              <p>{t("noPopularContent")}</p>
            )}
            <Carousel
              label={t("popularContent", { category: t("animeSeries") })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {popularSeries.map((series) => renderSeriesCard(series, true))}
            </Carousel>
          </section>

          <section className="media-catalog__section">
            <h2>{t("latestContent", { category: t("animeSeries") })}</h2>
            {recentLoading && <p>{t("loadingSeries")}</p>}
            {recentError && (
              <p role="alert">{t("catalogLoadError", { detail: recentError })}</p>
            )}
            {!recentLoading && !recentError && recentSeries.length === 0 && (
              <p>{t("noSeries")}</p>
            )}
            <Carousel
              label={t("latestContent", { category: t("animeSeries") })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recentSeries.map((series) => renderSeriesCard(series, true))}
            </Carousel>
          </section>

          <section className="media-catalog__section">
            <h2>{t("recommendations")}</h2>
            {recommendationsLoading && <p>{t("loadingRecommendations")}</p>}
            {recommendationsError && (
              <p role="alert">
                {t("catalogLoadError", { detail: recommendationsError })}
              </p>
            )}
            {!recommendationsLoading &&
              !recommendationsError &&
              recommendedSeries.length === 0 && (
                <p>{t("noRecommendations")}</p>
              )}
            <Carousel
              label={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recommendedSeries.map((item) =>
                renderSeriesCard(getRecommendationSeries(item), true),
              )}
            </Carousel>
            <div className="media-catalog__toolbar">
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setShowCatalog(true);
                }}
              >
                {t("viewAll")}
              </button>
            </div>
          </section>
        </>
      ) : (
        <>
          <header className="media-catalog__header">
            <h1>{t("allCategoryContent", { category: t("animeSeries") })}</h1>
          </header>
          <div className="media-catalog__toolbar">
            <button type="button" onClick={() => setShowCatalog(false)}>
              {t("backToSections")}
            </button>
          </div>
          <div className="media-catalog__filters">
            <label>
              {t("filterByGenre")}
              <select
                value={selectedFilter}
                onChange={(event) => {
                  setSelectedFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("allGenres")}</option>
                <optgroup label={t("genre")}>
                  {filterOptions
                    .filter((option) => option.kind === "genre")
                    .map((option) => (
                      <option
                        key={`${option.kind}:${option.value}`}
                        value={`${option.kind}:${option.value}`}
                      >
                        {getFilterLabel(option)}
                      </option>
                    ))}
                </optgroup>
                <optgroup label={t("theme")}>
                  {filterOptions
                    .filter((option) => option.kind === "tag")
                    .map((option) => (
                      <option
                        key={`${option.kind}:${option.value}`}
                        value={`${option.kind}:${option.value}`}
                      >
                        {getFilterLabel(option)}
                      </option>
                    ))}
                </optgroup>
              </select>
            </label>
            {availableAudio.length > 0 && (
              <label>
                {t("language")}
                <select
                  value={selectedAudio}
                  onChange={(event) => {
                    const value = event.target.value;
                    setSelectedAudio(
                      value === "sub" || value === "dub" || value === "raw"
                        ? value
                        : "",
                    );
                  }}
                >
                  <option value="">{t("allLanguages")}</option>
                  {availableAudio.map((audio) => (
                    <option key={audio} value={audio}>
                      {t(`audio${audio[0].toUpperCase()}${audio.slice(1)}`)}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {catalogLoading && <p>{t("loadingSeries")}</p>}
          {catalogError && (
            <p role="alert">{t("catalogLoadError", { detail: catalogError })}</p>
          )}
          {!catalogLoading &&
            !catalogError &&
            visibleCatalogSeries.length === 0 && (
              <p>{t("noCatalogResults")}</p>
            )}
          <div className="media-grid">
            {visibleCatalogSeries.map((series) => renderSeriesCard(series))}
          </div>
          {pageNumbers.length > 0 && (
            <nav
              className="media-catalog__pagination"
              aria-label={t("catalogPagination")}
            >
              <button
                type="button"
                disabled={page <= 1 || catalogLoading}
                onClick={() => setPage((current) => current - 1)}
              >
                {t("previousPage")}
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === page ? "page" : undefined}
                  disabled={catalogLoading}
                  onClick={() => setPage(pageNumber)}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= totalPages || catalogLoading}
                onClick={() => setPage((current) => current + 1)}
              >
                {t("nextPage")}
              </button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}

export default Series;
