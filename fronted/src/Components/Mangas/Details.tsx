import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { MangaCategory } from "../../api/manga.api";
import type { MangaChapter } from "../../interfaces/manga.interface";
import { useMangaStore } from "../../store/useManga.store";
import {
  ChapterListSkeleton,
  DetailPageSkeleton,
} from "../Commun/LoadingSkeleton";
import { formatDescription } from "../Commun/formatDescription";
import Seo from "../Commun/Seo";
import Recomendaciones from "./Recomendaciones";
const mangaCategories: readonly MangaCategory[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

const statusTranslations: Record<string, string> = {
  ongoing: "statusOngoing",
  completed: "statusCompleted",
  hiatus: "statusHiatus",
  cancelled: "statusCancelled",
};

function isMangaCategory(value: string | null): value is MangaCategory {
  return mangaCategories.some((category) => category === value);
}

function categoryFromLanguage(language: string | undefined): MangaCategory {
  switch (language?.toLowerCase()) {
    case "ko":
    case "kr":
      return "manhwa";
    case "cn":
    case "zh":
      return "manhua";
    case "en":
      return "comics";
    default:
      return "manga";
  }
}

function translationMatchesLanguage(
  translationLanguage: string | undefined,
  selectedLanguage: string,
) {
  const value = translationLanguage?.trim().toLowerCase() ?? "";
  if (selectedLanguage === "es") {
    return value === "es" || value.startsWith("es-") || value.includes("spanish") || value.includes("español");
  }
  return value === "en" || value.startsWith("en-") || value.includes("english");
}

function bestTranslation(
  translations: MangaChapter["translations"],
  language: string,
) {
  const preferred = translations.find((translation) =>
    translationMatchesLanguage(translation.language, language),
  );
  if (preferred) return preferred;
  return [...translations].sort((first, second) => {
    const firstDate = first.date ? new Date(first.date).getTime() : Number.NaN;
    const secondDate = second.date ? new Date(second.date).getTime() : Number.NaN;
    if (Number.isNaN(firstDate)) return Number.isNaN(secondDate) ? 0 : 1;
    if (Number.isNaN(secondDate)) return -1;
    return secondDate - firstDate;
  })[0];
}

function formatChapterDate(value: string | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function ProfileDetails() {
  const { nombre, id } = useParams<{ nombre: string; id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const mangaDetails = useMangaStore((state) => state.mangaDetails);
  const manga = useMangaStore((state) => state.selectedManga);
  const chapters = useMangaStore((state) => state.mangaChapterList);
  const loading = useMangaStore((state) => state.loading);
  const error = useMangaStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";
  const requestedChapterPage = Number(searchParams.get("chapterPage") ?? "1");
  const chapterPage =
    Number.isInteger(requestedChapterPage) && requestedChapterPage > 0
      ? requestedChapterPage
      : 1;
  const chapterLanguage = language.startsWith("es") ? "es" : "en";
  const synopsis = formatDescription(manga?.description);
  const seoFacts = [
    manga?.year ? `${t("publicationDate")}: ${manga.year}` : "",
    manga?.status ? `${t("status")}: ${manga.status}` : "",
    manga?.genres?.length
      ? `${t("genre")}: ${manga.genres
          .map((genre) => genre.name ?? genre.tag)
          .filter((name): name is string => Boolean(name))
          .join(", ")}`
      : "",
    manga?.authors?.length
      ? `${t("authors")}: ${manga.authors.map((author) => author.authors).join(", ")}`
      : "",
  ].filter(Boolean);
  const seoDescription = synopsis || seoFacts.join(" · ");
  const requestedCategory = searchParams.get("type");
  const category = requestedCategory === "adult"
    ? "adult"
    : isMangaCategory(requestedCategory)
    ? requestedCategory
    : categoryFromLanguage(manga?.originalLanguage);
  useEffect(() => {
    const slug = nombre ?? id;
    if (slug) {
      void mangaDetails(
        slug,
        "all",
        chapterPage,
        requestedCategory !== "adult",
      );
    }
  }, [chapterPage, id, mangaDetails, nombre, requestedCategory]);

  function updateChapterFilters(next: { page: number }) {
    setSearchParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set("chapterPage", String(next.page));
      return updated;
    });
  }

  if (loading) {
    return (
      <main className="page-shell">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <DetailPageSkeleton />
        <ChapterListSkeleton />
      </main>
    );
  }
  if (error) return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p role="status">{t("catalogUnavailable")}</p></main>;
  if (!manga) return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  if (manga.is18plus === true && category !== "adult") {
    return (
      <main className="page-shell">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <p role="alert">{t("adultContentRestricted")}</p>
        <Link to="/adulto">{t("adultCategory")}</Link>
      </main>
    );
  }
  if (category === "adult" && manga.is18plus !== true) {
    return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("notAdultContent")}</p></main>;
  }

  return (
    <main className="page-shell">
      <Seo
        title={t("seoDetailTitle", { title: manga.title })}
        description={seoDescription}
        image={manga.thumbnail}
        noIndex={category === "adult" || seoFacts.length === 0 && !synopsis}
        pageType="CreativeWork"
        structuredData={{
          name: manga.title,
          ...(synopsis ? { description: synopsis } : {}),
          ...(manga.thumbnail ? { image: manga.thumbnail } : {}),
          ...(manga.genres?.length
            ? {
                genre: manga.genres
                  .map((genre) => genre.name ?? genre.tag)
                  .filter((name): name is string => Boolean(name)),
              }
            : {}),
          ...(manga.year ? { datePublished: manga.year } : {}),
          ...(manga.authors?.length
            ? {
                author: manga.authors.map((author) => ({
                  "@type": "Person",
                  name: author.authors,
                })),
              }
            : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: category === "adult" ? t("adultCategory") : t(category),
            path: category === "adult" ? "/adulto" : `/${category}`,
          },
          { name: manga.title },
        ]}
      />
      <div className="media-detail__hero">
        {manga.thumbnail && <img src={manga.thumbnail} alt={manga.title} />}
        <div className="media-detail__content">
          <h1>{manga.title}</h1>
          {manga.title_alter && manga.title_alter.length > 0 && (
            <p className="media-detail__alternate-title">
              {manga.title_alter.join(" · ")}
            </p>
          )}
          {synopsis && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis">{synopsis}</p>
            </section>
          )}
          <dl>
            <div>
              <dt>{t("type")}</dt>
              <dd>{t(category)}</dd>
            </div>
            {manga.status && (
          <div>
            <dt>{t("status")}</dt>
            <dd>
              {statusTranslations[manga.status.toLowerCase()]
                ? t(statusTranslations[manga.status.toLowerCase()])
                : manga.status}
            </dd>
          </div>
            )}
            {manga.views !== undefined && (
          <div>
            <dt>{t("views")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.views)}</dd>
          </div>
            )}
            {manga.bookmark !== undefined && (
          <div>
            <dt>{t("favorites")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.bookmark)}</dd>
          </div>
            )}
            {manga.year && (
              <div>
                <dt>{t("publicationDate")}</dt>
                <dd>{manga.year}</dd>
              </div>
            )}
            {manga.authors && manga.authors.length > 0 && (
              <div>
                <dt>{t("authors")}</dt>
                <dd>{manga.authors.map((author) => author.authors).join(", ")}</dd>
              </div>
            )}
            {manga.genres && manga.genres.length > 0 && (
              <div className="media-detail__metadata--inline">
                <dt>{t("genre")}</dt>
                <dd>
                  {manga.genres
                    .map((genre) => genre.name ?? genre.tag)
                    .filter((name): name is string => Boolean(name))
                    .join(" · ")}
                </dd>
              </div>
            )}
          </dl>
        </div>
      </div>
      <h2>{t("chapters")} ({manga.chapters.total_chapters || chapters.length})</h2>
      {chapters.length === 0 ? (
        <p>{t("noChapters")}</p>
      ) : (
        <ol className="manga-chapters chapter-list-grid">
          {chapters.map((chapter, index) => (
            <li
              className="chapter-list__item"
              key={`${chapter.number ?? "chapter"}-${index}`}
            >
              {(() => {
                const translation = bestTranslation(
                  chapter.translations,
                  chapterLanguage,
                );
                const chapterTitle =
                  chapter.number !== undefined
                    ? t("chapter", { number: chapter.number })
                    : chapter.title ?? t("chapter", { number: index + 1 });
                const chapterDate = formatChapterDate(
                  translation?.date,
                  language,
                );

                return translation ? (
                  <Link
                    className="chapter-list__link"
                    to={`/${encodeURIComponent(manga.title)}/read/${encodeURIComponent(translation.id_chapter)}/${encodeURIComponent(chapterTitle)}?type=${category}&lang=${encodeURIComponent(chapterLanguage)}&chaptersPage=${chapterPage}`}
                    aria-label={`${chapterTitle}${chapterDate ? ` — ${chapterDate}` : ""}`}
                  >
                    <strong>{chapterTitle}</strong>
                    {chapterDate && (
                      <time dateTime={translation.date}>{chapterDate}</time>
                    )}
                  </Link>
                ) : (
                  <div className="chapter-list__link">
                    <strong>{chapterTitle}</strong>
                  </div>
                );
              })()}
            </li>
          ))}
        </ol>
      )}
      {(manga.chapters.total_pages ?? 1) > 1 && (
        <nav className="media-catalog__pagination chapter-list__pagination" aria-label={t("chapterPagination")}>
          <button
            type="button"
            disabled={chapterPage <= 1 || loading}
            onClick={() => updateChapterFilters({ page: chapterPage - 1 })}
          >
            {t("previousPage")}
          </button>
          <span>
            {t("pageOf", {
              page: manga.chapters.page ?? chapterPage,
              total: manga.chapters.total_pages,
            })}
          </span>
          <button
            type="button"
            disabled={chapterPage >= (manga.chapters.total_pages ?? chapterPage) || loading}
            onClick={() => updateChapterFilters({ page: chapterPage + 1 })}
          >
            {t("nextPage")}
          </button>
        </nav>
      )}
      <Recomendaciones
        slug={nombre ?? id ?? ""}
        language={language}
        tipo={category}
      />
    </main>
  );
}

export default ProfileDetails;