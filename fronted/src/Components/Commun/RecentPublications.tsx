import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getLatestChapters, type MangaCategory } from "../../api/manga.api";
import { getEpisodePreview } from "../../api/series.api";
import type {
  MangaChapter,
  MangaTranslation,
} from "../../interfaces/manga.interface";
import type {
  SeriesEpisode,
  SeriesEpisodeProvider,
} from "../../interfaces/Series.interface";
import { SkeletonBlock } from "./LoadingSkeleton";
import "./MediaCatalog.css";

function useNearViewport<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(
    () => !("IntersectionObserver" in window),
  );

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

  return { ref, visible };
}

function relativeDate(value: string | null | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
  for (const [unit, length] of units) {
    if (Math.abs(seconds) >= length) {
      return formatter.format(Math.round(seconds / length), unit);
    }
  }
  return formatter.format(seconds, "second");
}

function publicationDate(value: string | null | undefined, language: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function latestRelease(
  chapter: MangaChapter,
  language: string,
): MangaTranslation | undefined {
  const selectedLanguage = language.startsWith("es") ? "es" : "en";
  const matching = chapter.translations.filter((translation) => {
    const value = translation.language?.trim().toLowerCase() ?? "";
    return selectedLanguage === "es"
      ? value === "es" ||
          value.startsWith("es-") ||
          value.includes("spanish") ||
          value.includes("español")
      : value === "en" ||
          value.startsWith("en-") ||
          value.includes("english");
  });
  const recentFirst = (left: MangaTranslation, right: MangaTranslation) => {
    const leftDate = left.date ? new Date(left.date).getTime() : Number.NaN;
    const rightDate = right.date ? new Date(right.date).getTime() : Number.NaN;
    if (Number.isNaN(leftDate)) return Number.isNaN(rightDate) ? 0 : 1;
    if (Number.isNaN(rightDate)) return -1;
    return rightDate - leftDate;
  };
  return [...(matching.length > 0 ? matching : chapter.translations)]
    .sort(recentFirst)[0];
}

interface RecentMangaPublicationsProps {
  mangaId: string;
  title: string;
  category: MangaCategory | "adult";
  language: string;
  onLanguagesAvailable?: (mangaId: string, languages: string[]) => void;
}

export function RecentMangaPublications({
  mangaId,
  title,
  category,
  language,
  onLanguagesAvailable,
}: RecentMangaPublicationsProps) {
  const { t } = useTranslation();
  const { ref, visible } = useNearViewport<HTMLElement>();
  const [chapters, setChapters] = useState<MangaChapter[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getLatestChapters(mangaId, 3, "all", category !== "adult", title)
      .then((result) => {
        if (active) {
          const ordered = result
            .map((chapter, index) => ({
              chapter,
              index,
              release: latestRelease(chapter, language),
            }))
            .sort((left, right) => {
              const leftDate = left.release?.date
                ? new Date(left.release.date).getTime()
                : Number.NaN;
              const rightDate = right.release?.date
                ? new Date(right.release.date).getTime()
                : Number.NaN;
              if (Number.isNaN(leftDate)) {
                return Number.isNaN(rightDate) ? left.index - right.index : 1;
              }
              if (Number.isNaN(rightDate)) return -1;
              return rightDate - leftDate;
            })
            .slice(0, 3)
            .map(({ chapter }) => chapter);
          onLanguagesAvailable?.(
            mangaId,
            [
              ...new Set(
                ordered.flatMap((chapter) =>
                  chapter.translations
                    .map((translation) => translation.language?.trim().toLowerCase())
                    .filter((value): value is string => Boolean(value)),
                ),
              ),
            ],
          );
          setChapters(ordered);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : t("unknownError"));
        }
      });

    return () => {
      active = false;
    };
  }, [category, language, mangaId, onLanguagesAvailable, t, title, visible]);

  return (
    <section className="media-card__publications media-card__publications--manga" ref={ref}>
      <h4>{t("chapters")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton" />}
      {visible && chapters === null && !error && <SkeletonBlock className="publication-skeleton" />}
      {error && (
        <p role="status">{t("catalogUnavailable")}</p>
      )}
      {chapters && chapters.length > 0 && (
        <ul>
          {chapters.map((chapter, index) => {
            const release = latestRelease(chapter, language);
            const label =
              chapter.number !== undefined
                ? t("chapter", { number: chapter.number })
                : chapter.title ?? release?.name ?? t("publication");
            const chapterName =
              release?.name ??
              chapter.title ??
              (chapter.number !== undefined
                ? String(chapter.number)
                : t("publication"));
            const date = relativeDate(release?.date, language);
            const details = (
              <>
                <span className="media-card__chapter-chevron" aria-hidden="true">
                  »
                </span>
                <span className="media-card__chapter-title">{label}</span>
                {date && (
                  <time
                    dateTime={release?.date}
                    title={publicationDate(release?.date, language) ?? undefined}
                  >
                    {date}
                  </time>
                )}
              </>
            );

            return (
              <li key={`${release?.id_chapter ?? label}-${index}`}>
                {release && (
                  <Link
                    className="media-card__chapter-link"
                    to={`/${encodeURIComponent(title)}/read/${encodeURIComponent(release.id_chapter)}/${encodeURIComponent(chapterName)}?type=${category}`}
                    aria-label={`${t("read")} ${label}`}
                  >
                    {details}
                  </Link>
                )}
                {!release && details}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function latestEpisodes(providers: SeriesEpisodeProvider[]) {
  const unique = new Map<number, {
    episode: SeriesEpisode;
    provider: SeriesEpisodeProvider["name"];
  }>();
  const audioPriority: Record<SeriesEpisode["audio"], number> = {
    sub: 0,
    dub: 1,
    raw: 2,
  };

  for (const provider of providers) {
    for (const audio of ["sub", "dub", "raw"] as const) {
      for (const episode of provider.episodes?.[audio] ?? []) {
        const existing = unique.get(episode.number);
        if (
          !existing ||
          audioPriority[episode.audio] < audioPriority[existing.episode.audio]
        ) {
          unique.set(episode.number, { episode, provider: provider.name });
        }
      }
    }
  }

  return [...unique.values()]
    .sort((left, right) => {
      const leftDate = left.episode.airDate
        ? new Date(left.episode.airDate).getTime()
        : Number.NaN;
      const rightDate = right.episode.airDate
        ? new Date(right.episode.airDate).getTime()
        : Number.NaN;
      if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate)) {
        return rightDate - leftDate;
      }
      if (!Number.isNaN(leftDate)) return -1;
      if (!Number.isNaN(rightDate)) return 1;
      return right.episode.number - left.episode.number;
    })
    .slice(0, 3);
}

interface RecentSeriesPublicationsProps {
  seriesId: number;
  title: string;
  language: string;
  onAudioAvailable?: (
    seriesId: number,
    audioTypes: SeriesEpisode["audio"][],
  ) => void;
}

export function RecentSeriesPublications({
  seriesId,
  title,
  language,
  onAudioAvailable,
}: RecentSeriesPublicationsProps) {
  const { t } = useTranslation();
  const { ref, visible } = useNearViewport<HTMLElement>();
  const [episodes, setEpisodes] = useState<
    ReturnType<typeof latestEpisodes> | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getEpisodePreview(seriesId)
      .then((providers) => {
        if (active) {
          const audioTypes = [
            ...new Set(
              providers.flatMap((provider) =>
                (["sub", "dub", "raw"] as const).filter(
                  (audio) => (provider.episodes?.[audio]?.length ?? 0) > 0,
                ),
              ),
            ),
          ];
          onAudioAvailable?.(seriesId, audioTypes);
          setEpisodes(latestEpisodes(providers));
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : t("unknownError"));
        }
      });

    return () => {
      active = false;
    };
  }, [onAudioAvailable, seriesId, t, visible]);

  return (
    <section className="media-card__publications" ref={ref}>
      <h4>{t("episodes")}</h4>
      {!visible && <SkeletonBlock className="publication-skeleton" />}
      {visible && episodes === null && !error && <SkeletonBlock className="publication-skeleton" />}
      {error && (
        <p role="alert">{t("episodesLoadError", { detail: error })}</p>
      )}
      {episodes?.length === 0 && <p>{t("noEpisodeList")}</p>}
      {episodes && episodes.length > 0 && (
        <ul>
          {episodes.map(({ episode, provider }) => {
            const playable = episode.audio !== "raw";
            const target =
              `/animes/${encodeURIComponent(title)}/series/${seriesId}` +
              `/episode/${provider}/${episode.audio}/${episode.number}`;
            return (
              <li key={`${episode.number}:${episode.audio}`}>
                <Link
                  className="media-card__chapter-link"
                  to={playable ? target : `/animes/${encodeURIComponent(title)}/series/${seriesId}#episode-list`}
                  aria-label={t("playEpisode", { number: episode.number })}
                >
                  <span className="media-card__chapter-chevron" aria-hidden="true">
                    »
                  </span>
                  <span className="media-card__chapter-title">
                    {episode.title || t("episode", { number: episode.number })}
                  </span>
                  {relativeDate(episode.airDate, language) && (
                    <time
                      dateTime={episode.airDate ?? undefined}
                      title={
                        publicationDate(episode.airDate, language) ?? undefined
                      }
                    >
                      {relativeDate(episode.airDate, language)}
                    </time>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
