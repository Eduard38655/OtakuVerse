import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import {
  getMangaCatalogPage,
  getMangaTags,
  getLatestMangas,
  getPopularMangas,
  getRecommendedMangas,
  searchMangas,
  type MangaCategory,
  type MangaCatalogPage,
} from "../../api/manga.api";
import type {
  Manga,
  MangaGenre,
} from "../../interfaces/manga.interface";
import Carousel from "../Commun/Carousel";
import ComingSoonSection from "../Commun/ComingSoonSection";
import { MediaGridSkeleton } from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import { RecentMangaPublications } from "../Commun/RecentPublications";
import Seo from "../Commun/Seo";

const pageSize = 24;
const featuredGenres = [
  { id: "fantasy", key: "catalogGenreFantasy", aliases: ["fantasy", "fantasía"] },
  { id: "action", key: "catalogGenreAction", aliases: ["action", "acción"] },
  {
    id: "science-fiction",
    key: "catalogGenreScienceFiction",
    aliases: ["sci-fi", "science fiction", "ciencia ficción"],
  },
  {
    id: "supernatural",
    key: "catalogGenreSupernatural",
    aliases: ["supernatural", "sobrenatural"],
  },
  { id: "isekai", key: "catalogGenreIsekai", aliases: ["isekai"] },
  { id: "comedy", key: "catalogGenreComedy", aliases: ["comedy", "comedia"] },
  { id: "romance", key: "catalogGenreRomance", aliases: ["romance"] },
  { id: "seinen", key: "catalogGenreSeinen", aliases: ["seinen"] },
  { id: "mystery", key: "catalogGenreMystery", aliases: ["mystery", "misterio"] },
  { id: "drama", key: "catalogGenreDrama", aliases: ["drama"] },
] as const;

function normalizeGenre(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function getMangaGenres(manga: Manga) {
  return [...(manga.genres ?? []), ...(manga.tags ?? [])]
    .map((genre) => genre.name ?? genre.tag)
    .filter((genre): genre is string => Boolean(genre));
}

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
  compact = false,
  showChapters = false,
  onLanguagesAvailable,
}: {
  manga: Manga;
  category: MangaCategory;
  language: string;
  compact?: boolean;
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
      horizontal={compact}
      to={destination}
    >
      {!compact && (
        <p className="media-card__metadata">
          {t(category)}
          {manga.originalLanguage && ` · ${manga.originalLanguage.toUpperCase()}`}
          {status && ` · ${status}`}
        </p>
      )}
      {!compact && description && (
        <p className="media-card__description">{description}</p>
      )}
      {!compact && genres.length > 0 && (
        <div className="media-card__genres">
          {genres.map((genre) => <span key={genre}>{genre}</span>)}
        </div>
      )}
      {!compact && manga.stars !== undefined && (
        <p className="media-card__metadata">
          {t("score")}: {manga.stars}
        </p>
      )}
      {!compact && views !== undefined && (
        <p className="media-card__metadata">
          {t("views")}: {new Intl.NumberFormat(language).format(views)}
        </p>
      )}
      {!compact && manga.updated_at && !Number.isNaN(new Date(manga.updated_at).getTime()) && (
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

function MainContent({ type: routeType }: { type: MangaCategory }) {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const linkedSearchQuery = searchParams.get("search")?.trim() ?? "";
  const language = i18n.resolvedLanguage ?? "en";
  const category = routeType;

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
  const [linkedSearchState, setLinkedSearchState] = useState<{
    query: string;
    mangas: Manga[];
    error: string | null;
  } | null>(null);
  const [tags, setTags] = useState<MangaGenre[]>([]);
  const [tagsError, setTagsError] = useState<string | null>(null);
  const [catalogCategory, setCatalogCategory] = useState<MangaCategory | null>(
    linkedSearchQuery ? category : null,
  );
  const [selectedGenreKeys, setSelectedGenreKeys] = useState<string[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [searchQuery, setSearchQuery] = useState(linkedSearchQuery);
  const [selectedStatus, setSelectedStatus] = useState("");
  const [minimumScore, setMinimumScore] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [availableLanguagesById, setAvailableLanguagesById] = useState<
    Record<string, string[]>
  >({});
  const [page, setPage] = useState(1);
  const [catalogState, setCatalogState] = useState<{
    key: string;
    page: MangaCatalogPage | null;
    error: string | null;
  } | null>(null);
  const showCatalog =
    category !== null &&
    (catalogCategory === category || Boolean(linkedSearchQuery));
  const selectedTagIds = selectedGenreKeys.flatMap((genreKey) => {
    if (genreKey.startsWith("tag:")) return [genreKey.slice(4)];
    const featuredGenre = featuredGenres.find((genre) => genre.id === genreKey);
    if (!featuredGenre) return [];
    const tag = tags.find((item) =>
      featuredGenre.aliases.some(
        (alias) =>
          normalizeGenre(item.name ?? item.tag ?? "") === normalizeGenre(alias),
      ),
    );
    return tag?.id_tags ? [tag.id_tags] : [];
  });
  const selectedTagsKey = [...new Set(selectedTagIds)].join(",");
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
      ? `${category}:${page}:${selectedGenreKeys.join(",")}`
      : null;
  const catalogPage =
    catalogKey && catalogState?.key === catalogKey ? catalogState.page : null;
  const catalogError = linkedSearchQuery
    ? linkedSearchState?.query === linkedSearchQuery
      ? linkedSearchState.error
      : null
    : catalogKey && catalogState?.key === catalogKey
      ? catalogState.error
      : null;
  const catalogLoading = linkedSearchQuery
    ? linkedSearchState?.query !== linkedSearchQuery
    : catalogKey !== null && catalogState?.key !== catalogKey;
  const catalogMangas = linkedSearchQuery
    ? linkedSearchState?.query === linkedSearchQuery
      ? linkedSearchState.mangas
      : []
    : catalogPage?.mangas ?? [];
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
    if (!linkedSearchQuery || !category) return;
    let active = true;
    searchMangas(linkedSearchQuery, 1, pageSize)
      .then((mangas) => {
        if (active) {
          setLinkedSearchState({
            query: linkedSearchQuery,
            mangas,
            error: null,
          });
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setLinkedSearchState({
            query: linkedSearchQuery,
            mangas: [],
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [category, linkedSearchQuery, t]);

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

    getPopularMangas(category, 12)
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

    getRecommendedMangas(category, 12)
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

    getLatestMangas(1, 30, category)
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

    getMangaCatalogPage(
      category,
      page,
      pageSize,
      selectedTagsKey ? selectedTagsKey.split(",") : [],
    )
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
  }, [catalogKey, category, page, selectedTagsKey, t]);

  if (!category) {
    return (
      <main className="media-catalog">
        <Seo
          title={t("notFoundTitle")}
          description=""
          noIndex
        />
        {(routeType === "webtoons" || routeType === "novelas") && (
          <ComingSoonSection />
        )}
        <p>{t("unsupportedCategory")}</p>
      </main>
    );
  }

  const pageNumbers = getPageNumbers(
    page,
    catalogPage?.totalPages ?? 0,
  );
  const currentCatalogIds = new Set(catalogMangas.map((manga) => manga._id));
  const availableLanguages = [
    ...new Set(
      Object.entries(availableLanguagesById)
        .filter(([mangaId]) => currentCatalogIds.has(mangaId))
        .flatMap(([, languages]) => languages),
    ),
  ].sort();
  const visibleCatalogMangas = catalogMangas.filter(
    (manga) =>
      !selectedLanguage ||
      availableLanguagesById[manga._id] === undefined ||
      availableLanguagesById[manga._id].includes(selectedLanguage),
  );
  const featuredGenreTags = featuredGenres.map((genre) => ({
    ...genre,
    tag: tags.find((tag) =>
      genre.aliases.some((alias) =>
        normalizeGenre(tag.name ?? tag.tag ?? "") === normalizeGenre(alias),
      ),
    ),
    count:     catalogMangas.filter((manga) =>
      getMangaGenres(manga).some((name) =>
        genre.aliases.some((alias) => normalizeGenre(name) === normalizeGenre(alias)),
      ),
    ).length,
  }));
  const featuredTagIds = new Set(
    featuredGenreTags
      .map((genre) => genre.tag?.id_tags)
      .filter((id): id is string => Boolean(id)),
  );
  const genreFilterOptions = [
    ...featuredGenreTags.map((genre) => ({
      id: genre.id,
      label: t(genre.key),
    })),
    ...tags
      .filter((tag) => tag.id_tags && !featuredTagIds.has(tag.id_tags))
      .map((tag) => ({
        id: `tag:${tag.id_tags}`,
        label: tag.name ?? tag.tag ?? "",
      })),
  ];
  const selectedGenreLabels = selectedGenreKeys.map((key) => {
    const featuredGenre = featuredGenreTags.find((genre) => genre.id === key);
    if (featuredGenre) return t(featuredGenre.key);
    const tag = tags.find((item) => `tag:${item.id_tags}` === key);
    return tag?.name ?? tag?.tag ?? key;
  });
  const filteredCatalogMangas = visibleCatalogMangas
    .filter((manga) => {
      const matchesQuery = manga.title
        .toLocaleLowerCase(language)
        .includes(searchQuery.trim().toLocaleLowerCase(language));
      const matchesStatus =
        !selectedStatus ||
        manga.status?.toLowerCase() === selectedStatus;
      const matchesScore =
        !minimumScore || (manga.stars ?? 0) >= Number(minimumScore);
      const mangaGenres = getMangaGenres(manga);
      const matchesAllGenres = selectedGenreKeys.every((genreKey) => {
        const featuredGenre = featuredGenreTags.find(
          (genre) => genre.id === genreKey,
        );
        const selectedTag = tags.find(
          (tag) => `tag:${tag.id_tags}` === genreKey,
        );
        const names = featuredGenre?.aliases ?? [
          selectedTag?.name ?? selectedTag?.tag ?? "",
        ];
        return mangaGenres.some((name) =>
          names.some(
            (genreName) =>
              genreName &&
              normalizeGenre(name) === normalizeGenre(genreName),
          ),
        );
      });
      return matchesQuery && matchesStatus && matchesScore && matchesAllGenres;
    })
    .sort((first, second) => {
      if (sortBy === "title") return first.title.localeCompare(second.title, language);
      if (sortBy === "rating") return (second.stars ?? -1) - (first.stars ?? -1);
      return (second.stats_count?.views ?? second.views ?? 0) -
        (first.stats_count?.views ?? first.views ?? 0);
    });
  const hasActiveFilters =
    Boolean(
      searchQuery ||
      selectedGenreKeys.length > 0 ||
      selectedLanguage ||
      selectedStatus ||
      minimumScore,
    );
  const toggleGenreFilter = (key: string) => {
    setSelectedGenreKeys((current) =>
      current.includes(key)
        ? current.filter((value) => value !== key)
        : [...current, key],
    );
    setSelectedLanguage("");
    setPage(1);
  };
  const renderPoster = (manga: Manga) => (
    <MediaCard
      key={manga._id}
      title={manga.title}
      image={manga.thumbnail}
      posterOnly
      to={`/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${category}`}
    />
  );
  const renderMangaWithChapters = (manga: Manga) => (
    <MangaCard
      key={manga._id}
      manga={manga}
      category={category}
      language={language}
      compact
      showChapters
      onLanguagesAvailable={reportAvailableLanguages}
    />
  );

  return (
    <main className="media-catalog">
      <Seo
        title={t(`seoSections.${category}.title`)}
        description={t(`seoSections.${category}.description`)}
        pageType="CollectionPage"
        noIndex={Boolean(linkedSearchQuery)}
        structuredData={{
          name: t(category),
          description: t(`seoSections.${category}.description`),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t(category), path: `/${category}` },
        ]}
      />
      <h1 className="mb-3 text-3xl font-black tracking-tight">{t(category)}</h1>
      <p className="mb-6 max-w-3xl text-sm leading-6 text-[var(--app-muted)]">
        {t(`seoSections.${category}.intro`)}
      </p>
      {!showCatalog ? (
        <>
          <ComingSoonSection />
          <section className="media-catalog__section rounded-3xl border border-white/10 bg-[var(--app-surface)]/65 p-5 shadow-xl shadow-black/10 max-[600px]:rounded-2xl max-[600px]:p-3">
            {popularLoading && <MediaGridSkeleton count={8} />}
            {popularError && (
              <p role="status">{t("catalogUnavailable")}</p>
            )}
            {!popularLoading && !popularError && popularMangas.length === 0 && (
              <p>{t("noPopularContent")}</p>
            )}
            <Carousel
              label={t("popularContent", { category: t(category) })}
              heading={t("popularContent", { category: t(category) })}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
              wide
            >
              {popularMangas.map(renderPoster)}
            </Carousel>
          </section>

          <section className="media-catalog__section rounded-3xl border border-white/10 bg-[var(--app-surface)]/65 p-5 shadow-xl shadow-black/10 max-[600px]:rounded-2xl max-[600px]:p-3">
            <h2 className="mb-5 text-2xl font-black tracking-tight">{t("latestContent", { category: t(category) })}</h2>
            {latestLoading && <MediaGridSkeleton count={8} />}
            {latestError && (
              <p role="status">{t("catalogUnavailable")}</p>
            )}
            {!latestLoading && !latestError && recentMangas.length === 0 && (
              <p>{t("noCatalogResults")}</p>
            )}
            <div className="media-grid media-grid--recent">
              {recentMangas.map(renderMangaWithChapters)}
            </div>
            <div className="media-catalog__toolbar media-catalog__view-all-action">
              <button
                type="button"
                onClick={() => {
                  setPage(1);
                  setSelectedGenreKeys([]);
                  setSelectedLanguage("");
                  setSearchQuery("");
                  setSelectedStatus("");
                  setMinimumScore("");
                  setCatalogCategory(category);
                }}
              >
                {t("viewAll")}
              </button>
            </div>
          </section>

          <section className="media-catalog__section rounded-3xl border border-white/10 bg-[var(--app-surface)]/65 p-5 shadow-xl shadow-black/10 max-[600px]:rounded-2xl max-[600px]:p-3">
            {recommendationsLoading && <MediaGridSkeleton count={8} />}
            {recommendationsError && (
              <p role="status">{t("catalogUnavailable")}</p>
            )}
            {!recommendationsLoading &&
              !recommendationsError &&
              recommendedMangas.length === 0 && (
                <p>{t("noRecommendations")}</p>
              )}
            <Carousel
              label={t("recommendations")}
              heading={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {recommendedMangas.map(renderPoster)}
            </Carousel>
          </section>
        </>
      ) : (
        <>
          <div className="media-catalog__layout">
            <section
              className="media-catalog__results"
              id="catalog-results"
              aria-label={t("catalogResults")}
            >
              <div className="media-catalog__toolbar">
                <label className="media-catalog__search">
                  <span className="sr-only">{t("catalogSearchLabel")}</span>
                  <input
                    type="search"
                    placeholder={t("catalogSearchPlaceholder")}
                    value={searchQuery}
                    onChange={(event) => {
                      setSearchQuery(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label className="media-catalog__sort">
                  <span className="sr-only">{t("sortCatalog")}</span>
                  <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                    <option value="popular">{t("sortPopular")}</option>
                    <option value="rating">{t("sortRating")}</option>
                    <option value="title">{t("sortTitle")}</option>
                  </select>
                </label>
                <label className="media-catalog__quick-filter">
                  <span className="sr-only">{t("status")}</span>
                  <select
                    value={selectedStatus}
                    onChange={(event) => {
                      setSelectedStatus(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">{t("allStatuses")}</option>
                    <option value="ongoing">{t("statusOngoing")}</option>
                    <option value="completed">{t("statusCompleted")}</option>
                  </select>
                </label>
                <label className="media-catalog__quick-filter">
                  <span className="sr-only">{t("minimumScore")}</span>
                  <select
                    value={minimumScore}
                    onChange={(event) => {
                      setMinimumScore(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">{t("anyScore")}</option>
                    <option value="7">7+</option>
                    <option value="8">8+</option>
                    <option value="9">9+</option>
                  </select>
                </label>
                <label className="media-catalog__quick-filter">
                  <span className="sr-only">{t("language")}</span>
                  <select
                    value={selectedLanguage}
                    disabled={availableLanguages.length === 0}
                    onChange={(event) => {
                      setSelectedLanguage(event.target.value);
                      setPage(1);
                    }}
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
              </div>

              <div className="media-catalog__filters">
                <fieldset className="media-catalog__multi-filter">
                  <legend>{t("filterByGenre")}</legend>
                  <div className="media-catalog__multi-filter-options">
                    {genreFilterOptions.map((option) => {
                      const isSelected = selectedGenreKeys.includes(option.id);
                      return (
                        <button
                          key={option.id}
                          type="button"
                          className={`media-catalog__multi-filter-option${isSelected ? " is-active" : ""}`}
                          aria-pressed={isSelected}
                          onClick={() => toggleGenreFilter(option.id)}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
                {hasActiveFilters && (
                  <button
                    className="media-catalog__clear"
                    type="button"
                    onClick={() => {
                      setSelectedGenreKeys([]);
                      setSelectedLanguage("");
                      setSearchQuery("");
                      setSelectedStatus("");
                      setMinimumScore("");
                      setPage(1);
                    }}
                  >
                    {t("clearFilters")}
                  </button>
                )}
                {tagsError && (
                  <p role="alert">
                    {t("genreFilterLoadError", { detail: tagsError })}
                  </p>
                )}
              </div>

              <div className="media-catalog__results-heading">
                <div>
                  <h2>{t("catalogResults")}</h2>
                  <p>{t("catalogPageCount", { count: filteredCatalogMangas.length })}</p>
                </div>
                {selectedGenreLabels.length > 0 && (
                  <span className="media-catalog__active-filter">
                    {selectedGenreLabels.join(" · ")}
                  </span>
                )}
              </div>
              {catalogLoading && <MediaGridSkeleton count={12} />}
              {catalogError && (
                <p role="status">{t("catalogUnavailable")}</p>
              )}
              {!catalogLoading &&
                !catalogError &&
                filteredCatalogMangas.length === 0 && (
                  <p className="media-catalog__empty">{t("noCatalogResults")}</p>
                )}
              <div className="media-grid">
                {filteredCatalogMangas.map((manga) => (
                  <MangaCard
                    key={manga._id}
                    manga={manga}
                    category={category}
                    language={language}
                    compact
                    showChapters
                    onLanguagesAvailable={reportAvailableLanguages}
                  />
                ))}
              </div>
              {!linkedSearchQuery && pageNumbers.length > 0 && (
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
                      document.getElementById("catalog-results")?.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                      });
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
                        document.getElementById("catalog-results")?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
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
                      document.getElementById("catalog-results")?.scrollIntoView({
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
                    <p>{t("genreCountsPage")}</p>
                  </div>
                  <span aria-hidden="true">✦</span>
                </div>
                <div className="media-catalog__genre-list">
                  {featuredGenreTags.map((genre) => (
                    <button
                      key={genre.id}
                      type="button"
                      className={selectedGenreKeys.includes(genre.id) ? "is-active" : ""}
                      aria-pressed={selectedGenreKeys.includes(genre.id)}
                      onClick={() => toggleGenreFilter(genre.id)}
                    >
                      <span>{t(genre.key)}</span>
                      <span className="media-catalog__genre-count">{genre.count}</span>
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

export default MainContent;
