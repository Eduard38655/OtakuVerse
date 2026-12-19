import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { getMangaFormatChapters } from "../../api/manga.api";
import { getMangaFormatDetails } from "../../api/series.api";
import type { MangaFormatDetail } from "../../interfaces/Series.interface";
import type { MangaProviderChapter } from "../../interfaces/manga.interface";
import { DetailPageSkeleton } from "../Commun/LoadingSkeleton";
import Seo from "../Commun/Seo";
import { formatDescription } from "../Commun/formatDescription";

type CatalogCategory = "lightNovels" | "webtoons";

const statusTranslations: Record<string, string> = {
  completed: "statusCompleted",
  finished: "statusCompleted",
  ongoing: "statusOngoing",
  releasing: "statusOngoing",
  hiatus: "statusHiatus",
  cancelled: "statusCancelled",
};

function formatDate(
  value: MangaFormatDetail["startDate"],
  language: string,
) {
  if (!value?.year) return null;
  const date = new Date(
    Date.UTC(value.year, (value.month ?? 1) - 1, value.day ?? 1),
  );
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

function formatChapterDate(value: string | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function MangaFormatDetails({ category }: { category: CatalogCategory }) {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [result, setResult] = useState<{
    id: string;
    detail?: MangaFormatDetail;
    error?: string;
  } | null>(null);
  const [linkedChapters, setLinkedChapters] = useState<MangaProviderChapter[]>([]);
  const [chapterSourceErrors, setChapterSourceErrors] = useState<string[]>([]);
  const [chaptersLoading, setChaptersLoading] = useState(false);
  const [chaptersError, setChaptersError] = useState<string | null>(null);
  const language = i18n.resolvedLanguage ?? "en";
  const catalogPath = category === "webtoons" ? "/webtoons" : "/novelas";
  const currentResult = result && result.id === id ? result : null;
  const loading = Boolean(id) && currentResult === null;
  const detail = currentResult?.detail ?? null;
  const error = currentResult?.error ?? null;
  const synopsis = formatDescription(detail?.description);

  useEffect(() => {
    let active = true;
    if (!id) return () => {
      active = false;
    };

    getMangaFormatDetails(id)
      .then((result) => {
        if (active) setResult({ id, detail: result });
      })
      .catch((cause: unknown) => {
        if (active) {
          setResult({
            id,
            error:
              cause instanceof Error ? cause.message : t("catalogUnavailable"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [category, id, t]);

  useEffect(() => {
    let active = true;
    if (!detail) {
      setLinkedChapters([]);
      setChapterSourceErrors([]);
      setChaptersLoading(false);
      setChaptersError(null);
      return () => {
        active = false;
      };
    }

    const currentDetail = detail;
    setLinkedChapters([]);
    setChapterSourceErrors([]);
    setChaptersLoading(true);
    setChaptersError(null);

    async function loadChapters() {
      try {
        const result = await getMangaFormatChapters([
          currentDetail.title,
          currentDetail.titleRomaji ?? "",
          currentDetail.titleNative ?? "",
        ], language);
        if (active) {
          if (result.allProvidersFailed) {
            setChaptersError(result.errors.join("; "));
          } else {
            setLinkedChapters(result.chapters);
            setChapterSourceErrors(result.errors);
          }
        }
      } catch (cause: unknown) {
        if (active) {
          setChaptersError(
            cause instanceof Error ? cause.message : t("catalogUnavailable"),
          );
        }
      } finally {
        if (active) setChaptersLoading(false);
      }
    }

    void loadChapters();

    return () => {
      active = false;
    };
  }, [detail, language, t]);

  if (!id) {
    return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  }
  if (loading) {
    return (
      <main className="page-shell">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <DetailPageSkeleton />
      </main>
    );
  }
  if (error) {
    return (
      <main className="page-shell">
        <Seo title={t("seoLoadingTitle")} description="" noIndex />
        <Link to={catalogPath}>← {t("backToSections")}</Link>
        <p role="status">{error}</p>
      </main>
    );
  }
  if (!detail) {
    return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("mangaNotFound")}</p></main>;
  }

  const statusKey = statusTranslations[detail.status?.toLowerCase() ?? ""];
  const publicationDate = formatDate(detail.startDate, language);
  const returnPath = `${catalogPath}/${encodeURIComponent(id)}`;
  const seoFacts = [
    detail.status ? `${t("status")}: ${detail.status}` : "",
    publicationDate ? `${t("publicationDate")}: ${publicationDate}` : "",
    detail.genres.length
      ? `${t("genre")}: ${detail.genres.join(", ")}`
      : "",
    detail.averageScore != null
      ? `${t("score")}: ${detail.averageScore}%`
      : "",
    detail.volumes != null ? `${t("volumes")}: ${detail.volumes}` : "",
  ].filter(Boolean);
  const seoDescription = synopsis || seoFacts.join(" · ");

  return (
    <main className="page-shell">
      <Seo
        title={t("seoDetailTitle", { title: detail.title })}
        description={seoDescription}
        image={detail.poster}
        noIndex={!synopsis && seoFacts.length === 0}
        pageType={category === "lightNovels" ? "Book" : "ComicSeries"}
        structuredData={{
          name: detail.title,
          ...(synopsis ? { description: synopsis } : {}),
          ...(detail.poster ? { image: detail.poster } : {}),
          ...(detail.genres.length ? { genre: detail.genres } : {}),
          ...(publicationDate ? { datePublished: publicationDate } : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          {
            name: t(category),
            path: catalogPath,
          },
          { name: detail.title },
        ]}
      />
      <div className="media-detail__hero">
        {detail.poster && <img src={detail.poster} alt={detail.title} />}
        <div className="media-detail__content">
          <h1>{detail.title}</h1>
          {detail.titleNative && detail.titleNative !== detail.title && (
            <p className="media-detail__alternate-title">{detail.titleNative}</p>
          )}
          <dl>
            <div>
              <dt>{t("type")}</dt>
              <dd>{t(category)}</dd>
            </div>
            {detail.status && (
              <div>
                <dt>{t("status")}</dt>
                <dd>{statusKey ? t(statusKey) : detail.status}</dd>
              </div>
            )}
            {publicationDate && (
              <div>
                <dt>{t("publicationDate")}</dt>
                <dd>{publicationDate}</dd>
              </div>
            )}
            {linkedChapters.length > 0 && (
              <div>
                <dt>{t("availableChapters")}</dt>
                <dd>{new Intl.NumberFormat(language).format(linkedChapters.length)}</dd>
              </div>
            )}
            {detail.volumes != null && (
              <div>
                <dt>{t("volumes")}</dt>
                <dd>{new Intl.NumberFormat(language).format(detail.volumes)}</dd>
              </div>
            )}
            {detail.averageScore != null && (
              <div>
                <dt>{t("score")}</dt>
                <dd>{detail.averageScore}%</dd>
              </div>
            )}
          </dl>
          {detail.genres.length > 0 && (
            <section>
              <h2>{t("genre")}</h2>
              <p>{detail.genres.join(" · ")}</p>
            </section>
          )}
          {synopsis && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis">{synopsis}</p>
            </section>
          )}
          {detail.siteUrl && (
            <a href={detail.siteUrl} target="_blank" rel="noreferrer">
              {t("viewOnAniList")}
            </a>
          )}
        </div>
      </div>
      <section>
        <h2>{t("chapters")}</h2>
        {chapterSourceErrors.length > 0 && (
          <p role="status">{t("catalogSomeSectionsUnavailable")}</p>
        )}
        {chaptersLoading ? (
          <p role="status">{t("loadingChapters")}</p>
        ) : chaptersError ? (
          <p role="alert">{chaptersError}</p>
        ) : linkedChapters.length > 0 ? (
          <ol className="manga-chapters chapter-list-grid">
            {linkedChapters.map((chapter, index) => {
              const chapterTitle =
                chapter.number !== undefined
                  ? t("chapter", { number: chapter.number })
                  : chapter.title || t("chapter", { number: index + 1 });
              return (
                <li
                  className="chapter-list__item"
                  key={`${chapter.number ?? chapter.title}-${index}`}
                >
                  <strong>{chapterTitle}</strong>
                  <div className="chapter-list__sources">
                    {chapter.sources.map((source) => {
                      const params = new URLSearchParams({
                        type: category === "webtoons" ? "manhwa" : "manga",
                        lang: source.language ?? language,
                        chaptersPage: "1",
                        provider: source.provider,
                        mangaId: source.mangaId,
                        returnTo: returnPath,
                      });
                      if (source.token) params.set("token", source.token);
                      const date = formatChapterDate(source.date, language);
                      return (
                        <Link
                          key={`${source.provider}:${source.chapterId}:${source.language ?? ""}`}
                          className="chapter-list__link"
                          to={`/${encodeURIComponent(detail.title)}/read/${encodeURIComponent(source.chapterId)}/${encodeURIComponent(chapterTitle)}?${params}`}
                          aria-label={`${chapterTitle} — ${source.provider}${date ? ` — ${date}` : ""}`}
                        >
                          <span>{source.provider}</span>
                          {date && <time dateTime={source.date}>{date}</time>}
                        </Link>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <p>{t("noChapters")}</p>
        )}
      </section>
    </main>
  );
}

export default MangaFormatDetails;
