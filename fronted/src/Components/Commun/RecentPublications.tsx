import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getLatestChapters, type MangaCategory } from "../../api/manga.api";
import { getChapters } from "../../api/series.api";
import type {
  MangaChapter,
  MangaTranslation,
} from "../../interfaces/manga.interface";
import type {
  SeriesEpisode,
  SeriesEpisodeProvider,
} from "../../interfaces/Series.interface";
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

function latestRelease(chapter: MangaChapter): MangaTranslation | undefined {
  return [...chapter.translations].sort((left, right) => {
    const leftDate = left.date ? new Date(left.date).getTime() : Number.NaN;
    const rightDate = right.date ? new Date(right.date).getTime() : Number.NaN;
    if (Number.isNaN(leftDate)) return Number.isNaN(rightDate) ? 0 : 1;
    if (Number.isNaN(rightDate)) return -1;
    return rightDate - leftDate;
  })[0];
}

interface RecentMangaPublicationsProps {
  mangaId: string;
  title: string;
  category: MangaCategory;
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
    getLatestChapters(mangaId, 3)
      .then((result) => {
        if (active) {
          const ordered = result
            .map((chapter, index) => ({
              chapter,
              index,
              release: latestRelease(chapter),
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
  }, [mangaId, onLanguagesAvailable, t, visible]);

  return (
    <section className="media-card__publications" ref={ref}>
      <h4>{t("chapters")}</h4>
      {!visible && <p>{t("loadingChapters")}</p>}
      {visible && chapters === null && !error && <p>{t("loadingChapters")}</p>}
      {error && (
        <p role="alert">{t("chapterLoadError", { detail: error })}</p>
      )}
      {chapters?.length === 0 && <p>{t("noChapters")}</p>}
      {chapters && chapters.length > 0 && (
        <ul>
          {chapters.map((chapter, index) => {
            const release = latestRelease(chapter);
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

            return (
              <li key={`${release?.id_chapter ?? label}-${index}`}>
                <span>{label}</span>
                {chapter.translations.length > 0 && (
                  <small>
                    {[
                      ...new Set(
                        chapter.translations
                          .map((translation) => translation.language?.toUpperCase())
                          .filter((value): value is string => Boolean(value)),
                      ),
                    ].join(", ")}
                  </small>
                )}
                {relativeDate(release?.date, language) && (
                  <time dateTime={release?.date}>
                    {relativeDate(release?.date, language)}
                  </time>
                )}
                {release && (
                  <Link
                    to={`/${encodeURIComponent(title)}/read/${encodeURIComponent(release.id_chapter)}/${encodeURIComponent(chapterName)}?type=${category}`}
                  >
                    {t("read")}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function latestEpisodes(providers: SeriesEpisodeProvider[]) {
  const unique = new Map<string, {
    episode: SeriesEpisode;
    provider: SeriesEpisodeProvider["name"];
  }>();

  for (const provider of providers) {
    for (const audio of ["sub", "dub", "raw"] as const) {
      for (const episode of provider.episodes?.[audio] ?? []) {
        const key = `${episode.number}:${audio}`;
        if (!unique.has(key)) unique.set(key, { episode, provider: provider.name });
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
    getChapters(seriesId)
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
      {!visible && <p>{t("loadingEpisodes")}</p>}
      {visible && episodes === null && !error && <p>{t("loadingEpisodes")}</p>}
      {error && (
        <p role="alert">{t("episodesLoadError", { detail: error })}</p>
      )}
      {episodes?.length === 0 && <p>{t("noEpisodeList")}</p>}
      {episodes && episodes.length > 0 && (
        <ul>
          {episodes.map(({ episode, provider }) => {
            const query = new URLSearchParams({
              episode: String(episode.number),
              audio: episode.audio,
              provider,
            });
            const target = `/animes/${encodeURIComponent(title)}/series/${seriesId}`;
            const playable = episode.audio !== "raw";
            return (
              <li key={`${episode.number}:${episode.audio}`}>
                <span>
                  {episode.title || t("episode", { number: episode.number })}
                </span>
                <small>{t(`audio${episode.audio[0].toUpperCase()}${episode.audio.slice(1)}`)}</small>
                {relativeDate(episode.airDate, language) && (
                  <time dateTime={episode.airDate ?? undefined}>
                    {relativeDate(episode.airDate, language)}
                  </time>
                )}
                <Link
                  to={playable ? `${target}?${query}#episodes` : `${target}#episodes`}
                >
                  {t("watch")}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
