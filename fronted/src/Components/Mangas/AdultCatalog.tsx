import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  getAdultMangaCatalog,
  getAdultMangas,
  type AdultMangaCategory,
} from "../../api/manga.api";
import type { Manga } from "../../interfaces/manga.interface";
import { AdultGate } from "../Commun/AdultAccess";
import Carousel from "../Commun/Carousel";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentMangaPublications } from "../Commun/RecentPublications";

const EMPTY_MANGA: Manga[] = [];
const CATALOG_PAGE_SIZE = 24;

const categories: AdultMangaCategory[] = [
  "all",
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

function visiblePageNumbers(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const firstPage = Math.max(2, currentPage - 2);
  const lastPage = Math.min(totalPages - 1, currentPage + 2);
  const pages: (number | null)[] = [1];
  if (firstPage > 2) pages.push(null);
  for (let pageNumber = firstPage; pageNumber <= lastPage; pageNumber += 1) {
    pages.push(pageNumber);
  }
  if (lastPage < totalPages - 1) pages.push(null);
  pages.push(totalPages);
  return pages;
}

function AdultCatalogContent() {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? "en";
  const [category, setCategory] = useState<AdultMangaCategory>("all");
  const [showCatalog, setShowCatalog] = useState(false);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [catalogState, setCatalogState] = useState<{
    category: AdultMangaCategory;
    popular: Manga[];
    recent: Manga[];
    recommended: Manga[];
    failures: number;
  } | null>(null);
  const [fullCatalogState, setFullCatalogState] = useState<{
    category: AdultMangaCategory;
    query: string;
    mangas: Manga[];
    hasMore: boolean;
    error: string | null;
  } | null>(null);
  const loading = catalogState?.category !== category;
  const popular =
    catalogState?.category === category ? catalogState.popular : EMPTY_MANGA;
  const recent =
    catalogState?.category === category ? catalogState.recent : EMPTY_MANGA;
  const recommendedItems =
    catalogState?.category === category
      ? catalogState.recommended
      : EMPTY_MANGA;
  const failures =
    catalogState?.category === category ? catalogState.failures : 0;
  const error =
    !loading && failures === 3 ? t("catalogUnavailable") : null;
  const fullCatalog =
    fullCatalogState?.category === category &&
    fullCatalogState.query === catalogQuery
      ? fullCatalogState
      : null;
  const fullCatalogLoading =
    showCatalog &&
    (!fullCatalog ||
      (!fullCatalog.error &&
        fullCatalog.hasMore &&
        fullCatalog.mangas.length < page * CATALOG_PAGE_SIZE));
  const filteredFullCatalog = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return (fullCatalog?.mangas ?? [])
      .filter((manga) =>
        [manga.title, manga.slug ?? "", ...(manga.title_alter ?? [])].some((title) =>
          title.toLocaleLowerCase().includes(normalizedQuery),
        ),
      )
      .sort((first, second) => {
        if (sortBy === "title") {
          return first.title.localeCompare(second.title, language);
        }
        if (sortBy === "rating") {
          return (second.stars ?? -1) - (first.stars ?? -1);
        }
        return (
          (second.stats_count?.views ?? second.views ?? 0) -
          (first.stats_count?.views ?? first.views ?? 0)
        );
      });
  }, [fullCatalog?.mangas, language, query, sortBy]);
  const fullCatalogTotalPages = Math.max(
    1,
    Math.ceil(filteredFullCatalog.length / CATALOG_PAGE_SIZE),
  );
  const paginationTotalPages =
    fullCatalogTotalPages + (fullCatalog?.hasMore ? 1 : 0);
  const paginationPages = visiblePageNumbers(page, paginationTotalPages);
  const visibleFullCatalog =
    filteredFullCatalog.slice(
      (page - 1) * CATALOG_PAGE_SIZE,
      page * CATALOG_PAGE_SIZE,
    );
  const recommendations = useMemo(() => {
    if (recommendedItems.length > 0) {
      return [...new Map(recommendedItems.map((manga) => [manga._id, manga])).values()]
        .slice(0, 12);
    }
    const seed = popular[0];
    const candidates = [
      ...new Map([...popular, ...recent].map((manga) => [manga._id, manga])).values(),
    ].filter((manga) => manga._id !== seed?._id);
    if (!seed) return candidates.slice(0, 12);
    const genres = new Set(
      [...(seed.genres ?? []), ...(seed.tags ?? [])]
        .map((item) => item.id_tags ?? item.name ?? item.tag)
        .filter((item): item is string => Boolean(item))
        .map((item) => item.toLocaleLowerCase()),
    );
    return candidates
      .map((manga) => ({
        manga,
        score: [...(manga.genres ?? []), ...(manga.tags ?? [])].filter(
          (item) =>
            genres.has(
              (item.id_tags ?? item.name ?? item.tag ?? "").toLocaleLowerCase(),
            ),
        ).length,
      }))
      .sort((left, right) => right.score - left.score)
      .map(({ manga }) => manga)
      .slice(0, 12);
  }, [popular, recent, recommendedItems]);
  const featuredAdult = popular[0] ?? recent[0] ?? recommendations[0];

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setCatalogQuery(query.trim()),
      300,
    );
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      getAdultMangas("popular", category, 12),
      getAdultMangas("recommended", category, 12),
      getAdultMangas("recent", category, 30),
    ])
      .then(([popularResult, recommendedResult, recentResult]) => {
        if (!active) return;
        const popularItems =
          popularResult.status === "fulfilled" ? popularResult.value : [];
        const recommended =
          recommendedResult.status === "fulfilled"
            ? recommendedResult.value
            : [];
        const recentItems =
          recentResult.status === "fulfilled" ? recentResult.value : [];
        const failures = [
          popularResult,
          recommendedResult,
          recentResult,
        ].filter((result) => result.status === "rejected").length;
        if (failures > 0) {
          console.warn("Some adult catalog sections could not be loaded.");
        }
        setCatalogState({
          category,
          popular: popularItems,
          recent: recentItems,
          recommended,
          failures,
        });
      });

    return () => {
      active = false;
    };
  }, [category]);

  useEffect(() => {
    if (!showCatalog) return;
    const neededCount = page * CATALOG_PAGE_SIZE;
    let active = true;
    getAdultMangaCatalog(category, neededCount, catalogQuery)
      .then(({ mangas, hasMore }) => {
        if (active) {
          setFullCatalogState({
            category,
            query: catalogQuery,
            mangas,
            hasMore,
            error: null,
          });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setFullCatalogState((previous) => ({
            category,
            query: catalogQuery,
            mangas:
              previous?.category === category &&
              previous.query === catalogQuery
                ? previous.mangas
                : [],
            hasMore:
              previous?.category === category &&
              previous.query === catalogQuery
                ? previous.hasMore
                : false,
            error: cause instanceof Error ? cause.message : t("unknownError"),
          }));
        }
      });

    return () => {
      active = false;
    };
  }, [category, catalogQuery, page, showCatalog, t]);

  const renderCard = (manga: Manga, showChapters = false) => {
    const target = `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=adult`;
    return (
      <MediaCard
        key={manga._id}
        title={manga.title}
        image={manga.thumbnail}
        posterOnly={!showChapters}
        horizontal={showChapters}
        to={target}
      >
        {showChapters && (
          <RecentMangaPublications
            mangaId={manga._id}
            title={manga.slug ?? manga._id}
            category="adult"
            language={language}
          />
        )}
      </MediaCard>
    );
  };

  return (
    <main className="media-catalog">
      {!showCatalog ? (
        <>
          {!loading && featuredAdult?.thumbnail && (
            <section
              className="relative mb-10 grid min-h-[380px] overflow-hidden rounded-3xl border border-white/10 bg-slate-950 text-white shadow-2xl shadow-black/30 md:min-h-[430px] md:grid-cols-[1fr_0.8fr]"
              aria-labelledby="adult-featured-title"
            >
              <img
                className="absolute inset-0 h-full w-full scale-105 object-cover opacity-25 blur-md"
                src={featuredAdult.thumbnail}
                alt=""
                aria-hidden="true"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/65 to-black/20" />
              <div className="relative z-10 flex flex-col items-start justify-center p-7 md:p-12">
                <span className="mb-4 rounded-full border border-rose-300/40 bg-rose-500/20 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-rose-100 backdrop-blur">
                  {category === "all" ? t("adultCategory") : t(category)}
                </span>
                <h1
                  id="adult-featured-title"
                  className="mb-4 text-3xl font-black leading-tight tracking-tight drop-shadow-lg md:text-5xl"
                >
                  {featuredAdult.title}
                </h1>
                <p className="mb-6 max-w-xl text-sm leading-6 text-white/80 md:text-base">
                  {t("adultSourceNote")}
                </p>
                <Link
                  className="rounded-full bg-rose-500 px-6 py-3 font-bold text-white no-underline shadow-lg shadow-rose-950/40 transition hover:bg-rose-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                  to={`/${encodeURIComponent(featuredAdult.slug ?? featuredAdult._id)}/details/${encodeURIComponent(featuredAdult._id)}?type=adult`}
                >
                  {t("readNow")} <span aria-hidden="true">→</span>
                </Link>
              </div>
              <img
                className="relative z-10 mx-auto max-h-[360px] w-full object-contain px-7 pb-7 md:my-auto md:max-h-[390px] md:px-0 md:py-8 md:pr-10"
                src={featuredAdult.thumbnail}
                alt={featuredAdult.title}
              />
            </section>
          )}
          {loading && <MediaGridSkeleton count={6} />}
          {error && <p role="status">{error}</p>}
          {!loading && !error && failures > 0 && (
            <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
          )}
          {!loading && !error && popular.length === 0 && recent.length === 0 && (
            <p>{t("noAdultTitles")}</p>
          )}
          {!loading && !error && popular.length > 0 && (
            <section className="media-catalog__section">
              <Carousel
                label={t("popularContent", { category: t("adultCategory") })}
                heading={t("popularContent", { category: t("adultCategory") })}
                previousLabel={t("carouselPrevious")}
                nextLabel={t("carouselNext")}
              >
                {popular.map((manga) => renderCard(manga))}
              </Carousel>
            </section>
          )}
          {!loading && !error && recent.length > 0 && (
            <section className="media-catalog__section">
              <h2>{t("latestContent", { category: t("adultCategory") })}</h2>
              <div className="media-grid adult-catalog__grid">
                {recent.map((manga) => renderCard(manga, true))}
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
          )}
          {!loading && !error && recommendations.length > 0 && (
            <section className="media-catalog__section">
              <Carousel
                label={t("recommendations")}
                heading={t("recommendations")}
                previousLabel={t("carouselPrevious")}
                nextLabel={t("carouselNext")}
              >
                {recommendations.map((manga) => renderCard(manga))}
              </Carousel>
            </section>
          )}
        </>
      ) : (
        <>
          <div className="media-catalog__layout adult-catalog__layout">
            <section
              className="media-catalog__results"
              id="adult-catalog"
              aria-label={t("catalogResults")}
            >
              <div className="media-catalog__toolbar adult-catalog__toolbar">
                <label className="media-catalog__search">
                  <span className="sr-only">{t("catalogSearchLabel")}</span>
                  <input
                    type="search"
                    placeholder={t("catalogSearchPlaceholder")}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label className="media-catalog__sort">
                  <span className="sr-only">{t("sortCatalog")}</span>
                  <select
                    value={sortBy}
                    onChange={(event) => {
                      setSortBy(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="popular">{t("sortPopular")}</option>
                    <option value="rating">{t("sortRating")}</option>
                    <option value="title">{t("sortTitle")}</option>
                  </select>
                </label>
              </div>
              <div className="media-catalog__results-heading">
                <div>
                  <h2>{t("catalogResults")}</h2>
                  <p>
                    {t("catalogPageCount", { count: filteredFullCatalog.length })}
                  </p>
                </div>
                {category !== "all" && (
                  <span className="media-catalog__active-filter">
                    {t(category)}
                  </span>
                )}
              </div>
              {fullCatalogLoading && <MediaGridSkeleton count={12} />}
              {fullCatalog?.error && (
                <p role="status">{t("catalogUnavailable")}</p>
              )}
              {!fullCatalogLoading &&
                fullCatalog &&
                !fullCatalog.error &&
                filteredFullCatalog.length === 0 &&
                !fullCatalog.hasMore && (
                  <p className="media-catalog__empty">{t("noCatalogResults")}</p>
                )}
              <div className="media-grid">
                {visibleFullCatalog.map((manga) => renderCard(manga))}
              </div>
              {(fullCatalogTotalPages > 1 || fullCatalog?.hasMore) && (
                <nav
                  className="media-catalog__pagination"
                  aria-label={t("catalogPagination")}
                >
                  <button
                    type="button"
                    disabled={page <= 1 || fullCatalogLoading}
                    onClick={() => {
                      setPage((current) => current - 1);
                      document.getElementById("adult-catalog")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  >
                    {t("previousPage")}
                  </button>
                  {paginationPages.map((pageNumber, index) =>
                    pageNumber === null ? (
                      <span key={`ellipsis-${index}`} aria-hidden="true">
                        …
                      </span>
                    ) : (
                      <button
                        key={pageNumber}
                        type="button"
                        aria-current={page === pageNumber ? "page" : undefined}
                        disabled={page === pageNumber || fullCatalogLoading}
                        onClick={() => {
                          setPage(pageNumber);
                          document.getElementById("adult-catalog")?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                        }}
                      >
                        {pageNumber}
                      </button>
                    ),
                  )}
                  <span>
                    {fullCatalog?.hasMore
                      ? t("pageOfMore", { page })
                      : t("pageOf", { page, total: fullCatalogTotalPages })}
                  </span>
                  <button
                    type="button"
                    disabled={
                      (page >= fullCatalogTotalPages && !fullCatalog?.hasMore) ||
                      fullCatalogLoading
                    }
                    onClick={() => {
                      setPage((current) => current + 1);
                      document.getElementById("adult-catalog")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
                    }}
                  >
                    {t("nextPage")}
                  </button>
                </nav>
              )}
            </section>
            <aside className="media-catalog__sidebar">
              <section className="media-catalog__panel">
                <div className="media-catalog__panel-heading">
                  <div>
                    <h2>{t("catalogCategories")}</h2>
                  </div>
                  <span aria-hidden="true">✦</span>
                </div>
                <div className="media-catalog__genre-list">
                  {categories.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={category === option ? "is-active" : ""}
                      aria-pressed={category === option}
                      onClick={() => {
                        setCategory(option);
                        setPage(1);
                      }}
                    >
                      {t(option === "all" ? "allCategories" : option)}
                    </button>
                  ))}
                </div>
              </section>
            </aside>
          </div>
        </>
      )}
    </main>
  );
}

function AdultCatalog() {
  return (
    <AdultGate>
      <AdultCatalogContent />
    </AdultGate>
  );
}

export default AdultCatalog;
