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
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentSeriesPublications } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";

const pageSize = 24;
const popularSize = 30;
const FEATURED_SIZE = 12;
const RECENT_SIZE = 30;
type AnimeSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";
type AnimeLanding = "action" | "romance" | "season";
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

function getCurrentAnimeSeason(date = new Date()) {
  const seasons: AnimeSeason[] = ["WINTER", "SPRING", "SUMMER", "FALL"];
  return {
    season: seasons[Math.floor(date.getMonth() / 3)],
    year: date.getFullYear(),
  };
}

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

const DEFAULT_FILTER_OPTIONS = makeFilterOptions([]);

function resolveFilterOption(
  selected: string,
  options: SeriesFilterOption[],
): SeriesFilterOption | undefined {
  const existing = options.find(
    (option) => `${option.kind}:${option.value}` === selected,
  );
  if (existing) return existing;

  const separator = selected.indexOf(":");
  if (separator < 0) return undefined;
  const kind = selected.slice(0, separator);
  const value = selected.slice(separator + 1);
  if ((kind === "genre" || kind === "tag") && value) {
    return { kind, value };
  }
  return undefined;
}

function getFilterLabel(option: SeriesFilterOption) {
  return option.value;
}

function getRecommendationSeries(item: SeriesRecommendation) {
  return item.mediaRecommendation;
}

function sortRecentSeries(series: SeriesItem[]) {
  const unique = [...new Map(series.map((item) => [item.id, item])).values()];
  const timestamp = (item: SeriesItem) => {
    if (item.updatedAt) return item.updatedAt * 1000;
    const date = item.startDate;
    return date?.year
      ? Date.UTC(date.year, (date.month ?? 1) - 1, date.day ?? 1)
      : Number.NaN;
  };
  return unique.sort((first, second) => {
    const firstDate = timestamp(first);
    const secondDate = timestamp(second);
    if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
    if (Number.isNaN(secondDate)) return -1;
    return secondDate - firstDate;
  });
}

function Series({ landing }: { landing?: AnimeLanding }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? "en";
  const currentSeason = useMemo(() => getCurrentAnimeSeason(), []);
  const seasonLabel = t(`animeSeason.${currentSeason.season.toLowerCase()}`);
  const landingInterpolation = {
    season: seasonLabel,
    year: currentSeason.year,
  };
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
  const [showCatalog, setShowCatalog] = useState(Boolean(landing));
  const [selectedAudio, setSelectedAudio] = useState<SeriesEpisodeAudio | "">("");
  const [availableAudioById, setAvailableAudioById] = useState<
    Record<number, SeriesEpisodeAudio[]>
  >({});
  const [selectedFilters, setSelectedFilters] = useState<string[]>(() => {
    if (landing === "action") return ["genre:Action"];
    if (landing === "romance") return ["genre:Romance"];
    return [];
  });
  const [page, setPage] = useState(1);
  const [catalogState, setCatalogState] = useState<{
    key: string;
    page: SeriesPage | null;
    error: string | null;
  } | null>(null);
  const filterOptions = discoveryState?.options.length
    ? discoveryState.options
    : DEFAULT_FILTER_OPTIONS;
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
  const selectedFiltersKey = selectedFilters.join(",");
  const seasonFilterKey =
    landing === "season"
      ? `${currentSeason.season}:${currentSeason.year}`
      : "";
  const catalogKey = showCatalog
    ? `${page}:${selectedFiltersKey}:${seasonFilterKey}`
    : null;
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
  const matchingCategorySeries = (catalogPage?.results ?? []).filter((series) =>
    selectedFilters.every((selected) => {
      const option = resolveFilterOption(selected, filterOptions);
      if (!option) return true;
      if (option.kind === "genre") {
        return series.genres?.includes(option.value) ?? false;
      }
      return (
        series.tags?.some(
          (tag) => !tag.isMediaSpoiler && tag.name === option.value,
        ) ?? false
      );
    }),
  );
  const visibleCatalogSeries = matchingCategorySeries.filter(
    (series) =>
      !selectedAudio ||
      availableAudioById[series.id] === undefined ||
      availableAudioById[series.id].includes(selectedAudio),
  );

  useEffect(() => {
    if (landing) return;
    let active = true;
    const unknownError = t("unknownError");

    getRecentSeries(1, RECENT_SIZE)
      .then((result) => {
        if (active) {
          setRecentState({
            series: sortRecentSeries(result.results).slice(0, RECENT_SIZE),
            error: null,
          });
        }
      })
      .catch(async (cause: unknown) => {
        if (active) {
          try {
            const fallback = await getPopularSeries(1, RECENT_SIZE);
            if (active) {
              setRecentState({
                series: sortRecentSeries(fallback.results).slice(0, RECENT_SIZE),
                error: t("catalogFallbackNotice", {
                  detail:
                    cause instanceof Error ? cause.message : unknownError,
                }),
              });
            }
          } catch (fallbackCause: unknown) {
            if (active) {
              setRecentState({
                series: [],
                error: `${cause instanceof Error ? cause.message : unknownError}; ${
                  fallbackCause instanceof Error
                    ? fallbackCause.message
                    : unknownError
                }`,
              });
            }
          }
        }
      });

    async function loadPopularAndRecommendations() {
      try {
        const popularPage = await getPopularSeries(1, popularSize);
        if (!active) return;

        const popular = popularPage.results.slice(0, FEATURED_SIZE);
        setDiscoveryState({
          popular,
          options: makeFilterOptions(popularPage.results),
          error: null,
        });

        const seed = popular[0];
        if (!seed) return;

        try {
          const result = await getSeriesRecommendations(
            seed.id,
            1,
            FEATURED_SIZE,
          );
          const recommendations = result.recommendations.filter(
            (recommendation) =>
              recommendation.mediaRecommendation.isAdult !== true,
          );
          const fallback = popularPage.results
            .filter(
              (series) =>
                series.id !== seed.id,
            )
            .slice(0, FEATURED_SIZE)
            .map((series) => ({
              rating: 0,
              mediaRecommendation: series,
            }));
          if (active) {
            setRecommendationState({
              seedId: seed.id,
              items: recommendations.length > 0 ? recommendations : fallback,
              error: null,
            });
          }
        } catch (cause: unknown) {
          if (active) {
            const fallback = popularPage.results
              .filter(
                (series) =>
                  series.id !== seed.id,
              )
              .slice(0, FEATURED_SIZE)
              .map((series) => ({
                rating: 0,
                mediaRecommendation: series,
              }));
            setRecommendationState({
              seedId: seed.id,
              items: fallback,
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
  }, [landing, t]);

  useEffect(() => {
    if (!catalogKey) return;
    let active = true;
    const options = selectedFiltersKey
      .split(",")
      .filter(Boolean)
      .map((selected) => resolveFilterOption(selected, filterOptions))
      .filter((option): option is SeriesFilterOption => option !== undefined);

    getFilteredSeries(page, pageSize, {
      genres: options
        .filter((option) => option.kind === "genre")
        .map((option) => option.value),
      tags: options
        .filter((option) => option.kind === "tag")
        .map((option) => option.value),
      ...(landing === "season"
        ? { season: currentSeason.season, year: currentSeason.year }
        : {}),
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
  }, [
    catalogKey,
    currentSeason,
    filterOptions,
    landing,
    page,
    selectedFiltersKey,
    t,
  ]);

  const totalPages = catalogPage
    ? Math.ceil(catalogPage.total / catalogPage.perPage)
    : 0;
  const pageNumbers = getPageNumbers(page, totalPages);
  const landingKey = landing ? `animeLandings.${landing}` : "seoSections.anime";
  const seoTitle = landing
    ? t(`${landingKey}.title`, landingInterpolation)
    : t("seoSections.anime.title");
  const seoDescription = landing
    ? t(`${landingKey}.description`, landingInterpolation)
    : t("seoSections.anime.description");
  const pageHeading = landing
    ? t(`${landingKey}.heading`, landingInterpolation)
    : t("anime");
  const sectionIntro = landing
    ? t(`${landingKey}.intro`, landingInterpolation)
    : t("seoSections.anime.intro");

  const renderSeriesCard = (
    series: SeriesItem,
    coverOnly = false,
    horizontal = !coverOnly,
  ) => {
    const title = getSeriesTitle(series, language);
    const cover = series.coverImage?.extraLarge ?? series.coverImage?.large;

    return (
      <MediaCard
        key={series.id}
        title={title}
        image={cover}
        posterOnly={coverOnly}
        horizontal={horizontal}
        to={`/animes/${encodeURIComponent(title)}/series/${series.id}`}
      >
        {coverOnly ? null : (
          <RecentSeriesPublications
            seriesId={series.id}
            title={title}
            language={language}
            onAudioAvailable={reportAvailableAudio}
          />
        )}
      </MediaCard>
    );
  };

  return (
    <main className="media-catalog">
      <Seo
        title={seoTitle}
        description={seoDescription}
        pageType="CollectionPage"
        structuredData={{
          name: pageHeading,
          description: seoDescription,
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t("anime"), path: "/animes" },
          ...(landing ? [{ name: pageHeading }] : []),
        ]}
      />
      <h1 className="mb-3 text-3xl font-black tracking-tight">
        {pageHeading}
      </h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {sectionIntro}
      </p>
      {!showCatalog ? (
        <>
          <ComingSoonSection />
          <section className="media-catalog__section">
            {popularLoading && <MediaGridSkeleton count={8} />}
            {popularError && (
              <p role="status">{t("catalogUnavailable")}</p>
            )}
            {!popularLoading && !popularError && popularSeries.length === 0 && (
              <p>{t("noPopularContent")}</p>
            )}
            <Carousel
              label={t("popularContent", { category: t("animeSeries") })}
              heading={t("popularContent", { category: t("animeSeries") })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
              wide
            >
              {popularSeries.map((series) => renderSeriesCard(series, true))}
            </Carousel>
          </section>

          <section className="media-catalog__section">
            <h2 className="mb-5 text-2xl font-black tracking-tight">
              {t("latestContent", { category: t("animeSeries") })}
            </h2>
            {recentLoading && <MediaGridSkeleton count={8} />}
            {recentError && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            {!recentLoading && !recentError && recentSeries.length === 0 && (
              <p>{t("noSeries")}</p>
            )}
            <div className="media-grid series-recent-grid">
              {recentSeries.map((series) =>
                renderSeriesCard(series, false, true),
              )}
            </div>
            <div className="media-catalog__toolbar media-catalog__view-all-action">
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

          <section className="media-catalog__section">
            {recommendationsLoading && <MediaGridSkeleton count={8} />}
            {recommendationsError && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            {!recommendationsLoading &&
              !recommendationsError &&
              recommendedSeries.length === 0 && (
                <p>{t("noRecommendations")}</p>
              )}
            <Carousel
              label={t("recommendations")}
              heading={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recommendedSeries.map((item) =>
                renderSeriesCard(getRecommendationSeries(item), true),
              )}
            </Carousel>
          </section>
        </>
      ) : (
        <>
          <div className="media-catalog__filters">
            {(["genre", "tag"] as const).map((kind) => (
              <fieldset className="media-catalog__multi-filter" key={kind}>
                <legend>{t(kind === "genre" ? "genre" : "theme")}</legend>
                <div className="media-catalog__multi-filter-options">
                  {filterOptions
                    .filter((option) => option.kind === kind)
                    .map((option) => {
                      const key = `${option.kind}:${option.value}`;
                      const isSelected = selectedFilters.includes(key);
                      const isRequiredLandingFilter =
                        option.kind === "genre" &&
                        ((landing === "action" && option.value === "Action") ||
                          (landing === "romance" &&
                            option.value === "Romance"));
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`media-catalog__multi-filter-option${isSelected ? " is-active" : ""}`}
                          aria-pressed={isSelected}
                          disabled={isRequiredLandingFilter}
                          onClick={() => {
                            setSelectedFilters((current) =>
                              isSelected
                                ? current.filter((value) => value !== key)
                                : [...current, key],
                            );
                            setPage(1);
                          }}
                        >
                          {getFilterLabel(option)}
                        </button>
                      );
                    })}
                </div>
              </fieldset>
            ))}
            {selectedFilters.length > 0 && (
              <button
                type="button"
                className="media-catalog__clear"
                onClick={() => {
                  setSelectedFilters(
                    landing === "action"
                      ? ["genre:Action"]
                      : landing === "romance"
                        ? ["genre:Romance"]
                        : [],
                  );
                  setPage(1);
                }}
              >
                {t("allGenres")}
              </button>
            )}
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
          {catalogLoading && <MediaGridSkeleton count={12} />}
          {catalogError && (
            <p role="status">{t("catalogUnavailable")}</p>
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
