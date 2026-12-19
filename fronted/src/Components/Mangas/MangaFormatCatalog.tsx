import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  getPopularMangaFormat,
  type MangaFormatSection,
} from "../../api/series.api";
import {
  getLatestChapters,
  searchMangas,
} from "../../api/manga.api";
import type { MangaChapter } from "../../interfaces/manga.interface";
import type { ComingSoonMedia } from "../../interfaces/Series.interface";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton, SkeletonBlock } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import Seo from "../Commun/Seo";

type CatalogCategory = "lightNovels" | "webtoons";
type CatalogData = Record<MangaFormatSection, ComingSoonMedia[]>;
const pageSize = 30;
const statusFilterOptions = [
  { value: "RELEASING", label: "statusOngoing" },
  { value: "FINISHED", label: "statusCompleted" },
  { value: "HIATUS", label: "statusHiatus" },
  { value: "CANCELLED", label: "statusCancelled" },
  { value: "NOT_YET_RELEASED", label: "statusAnnounced" },
] as const;

const emptyCatalog: CatalogData = {
  popular: [],
  recommended: [],
  recent: [],
};

function MangaFormatChapterPreview({
  item,
  category,
}: {
  item: ComingSoonMedia;
  category: CatalogCategory;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(
    () => !("IntersectionObserver" in window),
  );
  const [chapters, setChapters] = useState<MangaChapter[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "160px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const normalize = (value: string) =>
      value
        .normalize("NFKD")
        .replace(/[^\w\s]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLocaleLowerCase();

    async function load() {
      try {
        const matches = await searchMangas(item.title, 1, 10);
        const normalized = normalize(item.title);
        const match =
          matches.find((manga) => normalize(manga.title) === normalized) ??
          matches.find((manga) => {
            const candidate = normalize(manga.title);
            return candidate.includes(normalized) || normalized.includes(candidate);
          });
        const result = match
          ? await getLatestChapters(match._id, 3, "all", true, item.title)
          : [];
        if (active) setChapters(result);
      } catch {
        if (active) setError(true);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [item.title, visible]);

  return (
    <section className="media-card__publications" ref={ref}>
      <h4>{t("chapters")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton" />}
      {visible && chapters === null && !error && (
        <SkeletonBlock className="publication-skeleton" />
      )}
      {error && <p role="status">{t("catalogUnavailable")}</p>}
      {chapters && chapters.length > 0 && (
        <ul>
          {chapters.map((chapter, index) => {
            const translation =
              chapter.translations.find((value) =>
                value.language?.toLowerCase().startsWith("es"),
              ) ?? chapter.translations[0];
            if (!translation) return null;
            const number = chapter.number ?? chapter.title ?? index + 1;
            const params = new URLSearchParams({
              type: category === "webtoons" ? "manhwa" : "manga",
              lang: translation.language ?? "en",
              chaptersPage: "1",
            });
            if (translation.provider) {
              params.set("provider", translation.provider);
              params.set("mangaId", translation.mangaId ?? "");
            }
            return (
              <li key={`${translation.id_chapter}-${index}`}>
                <Link
                  className="media-card__chapter-link"
                  to={`/${encodeURIComponent(item.title)}/read/${encodeURIComponent(translation.id_chapter)}/${encodeURIComponent(String(number))}?${params}`}
                >
                  <span className="media-card__chapter-chevron" aria-hidden="true">»</span>
                  <span className="media-card__chapter-title">
                    {t("chapter", { number })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MangaFormatCatalog({ category }: { category: CatalogCategory }) {
  const { t, i18n } = useTranslation();
  const [catalogState, setCatalogState] = useState<{
    category: CatalogCategory;
    sections: CatalogData;
    errors: string[];
  } | null>(null);
  const loading = catalogState?.category !== category;
  const sections =
    catalogState?.category === category
      ? catalogState.sections
      : emptyCatalog;
  const errors =
    catalogState?.category === category ? catalogState.errors : [];
  const [showCatalog, setShowCatalog] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [minimumScore, setMinimumScore] = useState("");
  const [sortOrder, setSortOrder] = useState("popular");
  const [page, setPage] = useState(1);
  const categoryLabel = t(category);

  useEffect(() => {
    let active = true;
    const sectionNames: MangaFormatSection[] =
      category === "webtoons"
        ? ["popular", "recent"]
        : ["popular", "recommended", "recent"];

    Promise.allSettled(
      sectionNames.map((section) => getPopularMangaFormat(category, section)),
    ).then((results) => {
      if (!active) return;
      const next = { ...emptyCatalog };
      const failures: string[] = [];
      results.forEach((result, index) => {
        const section = sectionNames[index];
        if (result.status === "fulfilled") {
          next[section] = result.value;
        } else {
          failures.push(
            result.reason instanceof Error
              ? result.reason.message
              : t("unknownError"),
          );
        }
      });
      setCatalogState({ category, sections: next, errors: failures });
    });

    return () => {
      active = false;
    };
  }, [category, t]);

  const recommended = useMemo(() => {
    if (sections.recommended.length > 0) return sections.recommended;
    const popularIds = new Set(sections.popular.map((item) => item.id));
    return sections.recent
      .filter((item) => !popularIds.has(item.id))
      .slice(0, pageSize);
  }, [sections.popular, sections.recent, sections.recommended]);
  const recent =
    sections.recent.length > 0 ? sections.recent : sections.popular;

  const catalog = useMemo(() => {
    const seen = new Set<number>();
    return [...sections.popular, ...recommended, ...recent].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [recent, recommended, sections.popular]);
  const availableGenres = useMemo(
    () =>
      [...new Set(catalog.flatMap((item) => item.genres ?? []))].sort((a, b) =>
        a.localeCompare(b, i18n.language),
      ),
    [catalog, i18n.language],
  );
  const filteredCatalog = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase(i18n.language);
    const filtered = catalog.filter((item) => {
      const matchesQuery = item.title
        .toLocaleLowerCase(i18n.language)
        .includes(normalizedQuery);
      const matchesGenre =
        !selectedGenre || item.genres?.includes(selectedGenre);
      const matchesStatus =
        !selectedStatus || item.statusCode === selectedStatus;
      const matchesScore =
        !minimumScore ||
        (item.averageScore ?? 0) >= Number(minimumScore);
      return matchesQuery && matchesGenre && matchesStatus && matchesScore;
    });

    if (sortOrder === "popular") {
      filtered.sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0));
    } else if (sortOrder === "recent") {
      filtered.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    } else if (sortOrder === "rating") {
      filtered.sort((a, b) => (b.averageScore ?? 0) - (a.averageScore ?? 0));
    } else if (sortOrder === "title") {
      filtered.sort((a, b) => a.title.localeCompare(b.title, i18n.language));
    }

    return filtered;
  }, [
    catalog,
    i18n.language,
    minimumScore,
    query,
    selectedGenre,
    selectedStatus,
    sortOrder,
  ]);
  const hasActiveFilters =
    query !== "" ||
    selectedGenre !== "" ||
    selectedStatus !== "" ||
    minimumScore !== "" ||
    sortOrder !== "popular";
  const totalPages = Math.ceil(filteredCatalog.length / pageSize);
  const catalogPage = filteredCatalog.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  const renderCard = (
    item: ComingSoonMedia,
    horizontal = false,
  ) => {
    return (
      <MediaCard
        key={item.id}
        title={item.title}
        image={item.poster}
        horizontal={horizontal}
        posterOnly={!horizontal}
        to={`/${category === "webtoons" ? "webtoons" : "novelas"}/${item.id}`}
      >
        {horizontal && (
          <MangaFormatChapterPreview item={item} category={category} />
        )}
      </MediaCard>
    );
  };

  const renderCarousel = (
    section: MangaFormatSection,
    items: ComingSoonMedia[],
  ) => {
    const heading =
      section === "popular"
        ? t("popularContent", { category: categoryLabel })
        : section === "recommended"
          ? t("recommendations")
          : t("latestContent", { category: categoryLabel });
    return (
      <section className="media-catalog__section" key={section}>
        {items.length > 0 ? (
          <Carousel
            label={heading}
            heading={heading}
            previousLabel={t("carouselPrevious")}
            nextLabel={t("carouselNext")}
          >
            {items.map((item) => renderCard(item))}
          </Carousel>
        ) : (
          <div>
            <h2>{heading}</h2>
            <p>{t("noCategoryResults", { category: categoryLabel })}</p>
          </div>
        )}
      </section>
    );
  };

  return (
    <main className="media-catalog">
      <Seo
        title={t(`seoSections.${category}.title`)}
        description={t(`seoSections.${category}.description`)}
        pageType="CollectionPage"
        structuredData={{
          name: categoryLabel,
          description: t(`seoSections.${category}.description`),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: categoryLabel,
            path: category === "webtoons" ? "/webtoons" : "/novelas",
          },
        ]}
      />
      <h1 className="mb-3 text-3xl font-black tracking-tight">{categoryLabel}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {t(`seoSections.${category}.intro`)}
      </p>
      {!showCatalog ? (
        <>
          <ComingSoonSection />
          {loading && <MediaGridSkeleton count={6} />}
          {errors.length > 0 && (
            <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
          )}
          {!loading && (
            <>
              {renderCarousel("popular", sections.popular)}
              <section className="media-catalog__section">
                <h2>{t("latestContent", { category: categoryLabel })}</h2>
                <div className="media-grid light-novel-recent-grid">
                  {recent.slice(0, 30).map((item) => renderCard(item, true))}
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
              {category !== "webtoons" &&
                renderCarousel("recommended", recommended)}
            </>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            className="media-catalog__back-button"
            onClick={() => setShowCatalog(false)}
          >
            {t("backToSections")}
          </button>
          <section id="format-catalog" className="media-catalog__section">
            <h2>{t("allCategoryContent", { category: categoryLabel })}</h2>
            {errors.length > 0 && (
              <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
            )}
            <div className="media-catalog__toolbar">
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
              <label className="media-catalog__quick-filter">
                <span className="sr-only">{t("sortCatalog")}</span>
                <select
                  aria-label={t("sortCatalog")}
                  value={sortOrder}
                  onChange={(event) => {
                    setSortOrder(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="popular">{t("sortPopularity")}</option>
                  <option value="recent">{t("sortRecent")}</option>
                  <option value="rating">{t("sortRating")}</option>
                  <option value="title">{t("sortTitle")}</option>
                </select>
              </label>
              <label className="media-catalog__quick-filter">
                <span className="sr-only">{t("status")}</span>
                <select
                  aria-label={t("status")}
                  value={selectedStatus}
                  onChange={(event) => {
                    setSelectedStatus(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("allStatuses")}</option>
                  {statusFilterOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(option.label)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="media-catalog__quick-filter">
                <span className="sr-only">{t("filterByGenre")}</span>
                <select
                  aria-label={t("filterByGenre")}
                  value={selectedGenre}
                  onChange={(event) => {
                    setSelectedGenre(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("allGenres")}</option>
                  {availableGenres.map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="media-catalog__quick-filter">
                <span className="sr-only">{t("minimumScore")}</span>
                <select
                  aria-label={t("minimumScore")}
                  value={minimumScore}
                  onChange={(event) => {
                    setMinimumScore(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">{t("anyScore")}</option>
                  <option value="70">7+</option>
                  <option value="80">8+</option>
                  <option value="90">9+</option>
                </select>
              </label>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setSelectedGenre("");
                    setSelectedStatus("");
                    setMinimumScore("");
                    setSortOrder("popular");
                    setPage(1);
                  }}
                >
                  {t("clearFilters")}
                </button>
              )}
            </div>
            <div className="media-grid media-grid--paged-catalog">
              {catalogPage.map((item) => renderCard(item))}
            </div>
            {catalogPage.length === 0 && (
              <p role="status">{t("noCatalogResults")}</p>
            )}
            {totalPages > 1 && (
              <nav
                className="media-catalog__pagination"
                aria-label={t("catalogPagination")}
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((current) => current - 1);
                    document.getElementById("format-catalog")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("previousPage")}
                </button>
                <span>{t("pageOf", { page, total: totalPages })}</span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setPage((current) => current + 1);
                    document.getElementById("format-catalog")?.scrollIntoView({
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
        </>
      )}
    </main>
  );
}

export default MangaFormatCatalog;
