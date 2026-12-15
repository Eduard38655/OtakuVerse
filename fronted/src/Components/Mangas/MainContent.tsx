import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import {
  getMangaCatalogPage,
  getMangaTags,
  getLatestMangas,
  getPopularMangas,
  getRecommendedMangas,
  type MangaCategory,
  type MangaCatalogPage,
} from "../../api/manga.api";
import type {
  Manga,
  MangaGenre,
} from "../../interfaces/manga.interface";
import Carousel from "../Commun/Carousel";
import MediaCard from "../Commun/MediaCard";
import { RecentMangaPublications } from "../Commun/RecentPublications";

const categories: MangaCategory[] = ["manga", "manhwa", "manhua", "comics"];
const pageSize = 24;

function getPageNumbers(currentPage: number, totalPages: number) {
  const count = Math.min(5, totalPages);
  const start = Math.min(
    Math.max(1, currentPage - 2),
    Math.max(1, totalPages - count + 1),
  );
  return Array.from({ length: count }, (_, index) => start + index);
}

function MangaCard({
  manga,
  category,
  language,
  showChapters = false,
  onLanguagesAvailable,
}: {
  manga: Manga;
  category: MangaCategory;
  language: string;
  showChapters?: boolean;
  onLanguagesAvailable?: (mangaId: string, languages: string[]) => void;
}) {
  const { t } = useTranslation();
  const title = manga.title;
  const views = manga.stats_count?.views ?? manga.views;
  const destination = `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`;
  const genres = [...(manga.genres ?? []), ...(manga.tags ?? [])]
    .map((genre) => genre.name ?? genre.tag)
    .filter((genre, index, list): genre is string =>
      Boolean(genre) && list.indexOf(genre) === index,
    )
    .slice(0, 4);
  const description = manga.description
    ?.replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  const statusKey: Record<string, string> = {
    ongoing: "statusOngoing",
    completed: "statusCompleted",
    "on-hold": "statusHiatus",
    hiatus: "statusHiatus",
    cancelled: "statusCancelled",
  };
  const status = manga.status
    ? statusKey[manga.status.toLowerCase()]
      ? t(statusKey[manga.status.toLowerCase()])
      : manga.status
    : null;

  return (
    <MediaCard
      title={title}
      image={manga.thumbnail}
      to={destination}
    >
      <p className="media-card__metadata">
        {t(category)}
        {manga.originalLanguage && ` · ${manga.originalLanguage.toUpperCase()}`}
        {status && ` · ${status}`}
      </p>
      {description && (
        <p className="media-card__description">{description}</p>
      )}
      {genres.length > 0 && (
        <div className="media-card__genres">
          {genres.map((genre) => <span key={genre}>{genre}</span>)}
        </div>
      )}
      {manga.stars !== undefined && (
        <p className="media-card__metadata">
          {t("score")}: {manga.stars}
        </p>
      )}
      {views !== undefined && (
        <p className="media-card__metadata">
          {t("views")}: {new Intl.NumberFormat(language).format(views)}
        </p>
      )}
      {manga.updated_at && !Number.isNaN(new Date(manga.updated_at).getTime()) && (
        <p className="media-card__metadata">
          {t("lastUpdated")}:{" "}
          {new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(
            new Date(manga.updated_at),
          )}
        </p>
      )}
      {showChapters && (
        <RecentMangaPublications
          mangaId={manga._id}
          title={manga.slug ?? manga._id}
          category={category}
          language={language}
          onLanguagesAvailable={onLanguagesAvailable}
        />
      )}
    </MediaCard>
  );
}

function MainContent() {
  const { t, i18n } = useTranslation();
  const { tipo: routeType } = useParams<{ tipo: string }>();
  const language = i18n.resolvedLanguage ?? "en";
  const category =
    routeType === undefined
      ? "manga"
      : categories.find((tipo) => tipo === routeType) ?? null;

  const [popularState, setPopularState] = useState<{
    category: MangaCategory;
    mangas: Manga[];
    error: string | null;
  } | null>(null);
  const [recommendationsState, setRecommendationsState] = useState<{
    category: MangaCategory;
    mangas: Manga[];
    error: string | null;
  } | null>(null);
  const [latestState, setLatestState] = useState<{
    category: MangaCategory;
    mangas: Manga[];
    error: string | null;
  } | null>(null);
  const [tags, setTags] = useState<MangaGenre[]>([]);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] =
    useState<MangaCategory | null>(null);
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [availableLanguagesById, setAvailableLanguagesById] = useState<
    Record<string, string[]>
  >({});
  const [page, setPage] = useState(1);
  const [catalogState, setCatalogState] = useState<{
    key: string;
    page: MangaCatalogPage | null;
    error: string | null;
  } | null>(null);
  const showCatalog = category !== null && catalogCategory === category;
  const popularMangas =
    category && popularState?.category === category
      ? popularState.mangas
      : [];
  const popularError =
    category && popularState?.category === category
      ? popularState.error
      : null;
  const popularLoading = category !== null && popularState?.category !== category;
  const recommendedMangas =
    category && recommendationsState?.category === category
      ? recommendationsState.mangas
      : [];
  const recommendationsError =
    category && recommendationsState?.category === category
      ? recommendationsState.error
      : null;
  const recommendationsLoading =
    category !== null && recommendationsState?.category !== category;
  const recentMangas =
    category && latestState?.category === category ? latestState.mangas : [];
  const latestError =
    category && latestState?.category === category ? latestState.error : null;
  const latestLoading = category !== null && latestState?.category !== category;
  const catalogKey =
    category && showCatalog
      ? `${category}:${page}:${selectedTag}`
      : null;
  const catalogPage =
    catalogKey && catalogState?.key === catalogKey ? catalogState.page : null;
  const catalogError =
    catalogKey && catalogState?.key === catalogKey ? catalogState.error : null;
  const catalogLoading =
    catalogKey !== null && catalogState?.key !== catalogKey;
  const reportAvailableLanguages = useCallback(
    (mangaId: string, languages: string[]) => {
      setAvailableLanguagesById((current) => {
        const previous = current[mangaId];
        if (
          previous &&
          previous.length === languages.length &&
          previous.every((languageCode) => languages.includes(languageCode))
        ) {
          return current;
        }
        return { ...current, [mangaId]: languages };
      });
    },
    [],
  );

  useEffect(() => {
    let active = true;
    getMangaTags()
      .then((result) => {
        if (active) setTags(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setTagsError(
            cause instanceof Error ? cause.message : t("unknownError"),
          );
        }
      });

    return () => {
      active = false;
    };
  }, [t]);

  useEffect(() => {
    if (!category) return;
    let active = true;

    getPopularMangas(category, 8)
      .then((result) => {
        if (active) {
          setPopularState({ category, mangas: result, error: null });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setPopularState({
            category,
            mangas: [],
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    getRecommendedMangas(category, 8)
      .then((result) => {
        if (active) {
          setRecommendationsState({
            category,
            mangas: result,
            error: null,
          });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setRecommendationsState({
            category,
            mangas: [],
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    getLatestMangas(1, 8, category)
      .then((result) => {
        if (active) setLatestState({ category, mangas: result, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setLatestState({
            category,
            mangas: [],
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [category, t]);

  useEffect(() => {
    if (!catalogKey || !category) return;
    let active = true;

    getMangaCatalogPage(category, page, pageSize, selectedTag || undefined)
      .then((result) => {
        if (active) setCatalogState({ key: catalogKey, page: result, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setCatalogState({
            key: catalogKey,
            page: null,
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [catalogKey, category, page, selectedTag, t]);

  if (!category) {
    return (
      <main className="media-catalog">
        <p>{t("unsupportedCategory")}</p>
      </main>
    );
  }

  const pageNumbers = getPageNumbers(
    page,
    catalogPage?.totalPages ?? 0,
  );
  const tagsByGroup = ["genre", "theme"].map((group) => ({
    group,
    tags: tags.filter((tag) => tag.group === group && tag.id_tags),
  }));
  const currentCatalogIds = new Set(
    (catalogPage?.mangas ?? []).map((manga) => manga._id),
  );
  const availableLanguages = [
    ...new Set(
      Object.entries(availableLanguagesById)
        .filter(([mangaId]) => currentCatalogIds.has(mangaId))
        .flatMap(([, languages]) => languages),
    ),
  ].sort();
  const visibleCatalogMangas = (catalogPage?.mangas ?? []).filter(
    (manga) =>
      !selectedLanguage ||
      availableLanguagesById[manga._id] === undefined ||
      availableLanguagesById[manga._id].includes(selectedLanguage),
  );
  const renderPoster = (manga: Manga) => (
    <MediaCard
      key={manga._id}
      title={manga.title}
      image={manga.thumbnail}
      posterOnly
      to={`/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`}
    />
  );

  return (
    <main className="media-catalog">
      {!showCatalog ? (
        <>
          <header className="media-catalog__header">
            <h1>{t(category)}</h1>
          </header>
          <section className="media-catalog__section">
            <h2>{t("popularContent", { category: t(category) })}</h2>
            {popularLoading && <p>{t("loadingCatalog")}</p>}
            {popularError && (
              <p role="alert">{t("catalogLoadError", { detail: popularError })}</p>
            )}
            {!popularLoading && !popularError && popularMangas.length === 0 && (
              <p>{t("noPopularContent")}</p>
            )}
            <Carousel
              label={t("popularContent", { category: t(category) })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {popularMangas.map(renderPoster)}
            </Carousel>
          </section>

          <section className="media-catalog__section">
            <h2>{t("latestContent", { category: t(category) })}</h2>
            {latestLoading && <p>{t("loadingCatalog")}</p>}
            {latestError && (
              <p role="alert">{t("catalogLoadError", { detail: latestError })}</p>
            )}
            {!latestLoading && !latestError && recentMangas.length === 0 && (
              <p>{t("noCatalogResults")}</p>
            )}
            <Carousel
              label={t("latestContent", { category: t(category) })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recentMangas.map(renderPoster)}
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
              recommendedMangas.length === 0 && (
                <p>{t("noRecommendations")}</p>
              )}
            <Carousel
              label={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recommendedMangas.map(renderPoster)}
            </Carousel>
            <div className="media-catalog__toolbar">
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedTag("");
                  setSelectedLanguage("");
                  setCatalogCategory(category);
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
            <h1>{t("allCategoryContent", { category: t(category) })}</h1>
          </header>
          <div className="media-catalog__toolbar">
            <button type="button" onClick={() => setCatalogCategory(null)}>
              {t("backToSections")}
            </button>
          </div>
          <div className="media-catalog__filters">
            <label>
              {t("filterByGenre")}
              <select
                value={selectedTag}
                onChange={(event) => {
                  setSelectedTag(event.target.value);
                  setSelectedLanguage("");
                  setPage(1);
                }}
              >
                <option value="">{t("allGenres")}</option>
                {tagsByGroup.map(({ group, tags: groupTags }) => (
                  <optgroup key={group} label={t(group)}>
                    {groupTags.map((tag) => (
                      <option key={tag.id_tags} value={tag.id_tags}>
                        {tag.name ?? tag.tag}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>
            {availableLanguages.length > 0 && (
              <label>
                {t("language")}
                <select
                  value={selectedLanguage}
                  onChange={(event) => setSelectedLanguage(event.target.value)}
                >
                  <option value="">{t("allLanguages")}</option>
                  {availableLanguages.map((code) => {
                    let label = code.toUpperCase();
                    try {
                      label =
                        new Intl.DisplayNames([language], { type: "language" })
                          .of(code) ?? label;
                    } catch {
                      label = code.toUpperCase();
                    }
                    return (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}
            {tagsError && (
              <p role="alert">
                {t("genreFilterLoadError", { detail: tagsError })}
              </p>
            )}
          </div>
          {catalogLoading && <p>{t("loadingCatalog")}</p>}
          {catalogError && (
            <p role="alert">{t("catalogLoadError", { detail: catalogError })}</p>
          )}
          {!catalogLoading &&
            !catalogError &&
            visibleCatalogMangas.length === 0 && (
              <p>{t("noCatalogResults")}</p>
            )}
          <div className="media-grid">
            {visibleCatalogMangas.map((manga) => (
              <MangaCard
                key={manga._id}
                manga={manga}
                category={category}
                language={language}
                showChapters
                onLanguagesAvailable={reportAvailableLanguages}
              />
            ))}
          </div>
          {pageNumbers.length > 0 && (
            <nav
              className="media-catalog__pagination"
              aria-label={t("catalogPagination")}
            >
              <button
                type="button"
                disabled={page <= 1 || catalogLoading}
                onClick={() => {
                  setSelectedLanguage("");
                  setPage((current) => current - 1);
                }}
              >
                {t("previousPage")}
              </button>
              {pageNumbers.map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  aria-current={pageNumber === page ? "page" : undefined}
                  disabled={catalogLoading}
                  onClick={() => {
                    setSelectedLanguage("");
                    setPage(pageNumber);
                  }}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                disabled={page >= (catalogPage?.totalPages ?? page) || catalogLoading}
                onClick={() => {
                  setSelectedLanguage("");
                  setPage((current) => current + 1);
                }}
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

export default MainContent;
