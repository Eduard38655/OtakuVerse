import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getEpisodePreview } from "../../api/series.api";
import type {
  SeriesEpisodeAudio,
  SeriesEpisode,
  SeriesEpisodeProvider,
  SeriesEpisodeProviderName,
} from "../../interfaces/Series.interface";
import { useSeriesStore } from "../../store/useSeries.store";
import Carousel from "../Commun/Carousel";
import { formatDescription } from "../Commun/formatDescription";
import {
  ChapterListSkeleton,
  DetailPageSkeleton,
} from "../Commun/LoadingSkeleton";
import MediaCard from "../Commun/MediaCard";
import Seo from "../Commun/Seo";

const audioTypes: SeriesEpisodeAudio[] = ["sub", "dub", "raw"];
const episodesPerPage = 24;

interface EpisodeChoice {
  number: number;
  candidates: {
    provider: SeriesEpisodeProviderName;
    episode: SeriesEpisode;
  }[];
}

function formatAirDate(value: string, language: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function AnimeDetails() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [episodePagination, setEpisodePagination] = useState<{
    seriesId: string | null;
    page: number;
  }>({ seriesId: null, page: 1 });
  const [episodePreview, setEpisodePreview] = useState<{
    seriesId: string;
    providers: SeriesEpisodeProvider[];
  } | null>(null);
  const episodePage =
    episodePagination.seriesId === (id ?? null)
      ? episodePagination.page
      : 1;
  const loadSeries = useSeriesStore((state) => state.getSeriesDetails);
  const loadEpisodes = useSeriesStore((state) => state.getChapters);
  const selectedSeries = useSeriesStore((state) => state.selectedSeries);
  const fullEpisodeProviders = useSeriesStore((state) => state.episodeProviders);
  const episodesLoading = useSeriesStore((state) => state.episodesLoading);
  const episodesError = useSeriesStore((state) => state.episodesError);
  const loading = useSeriesStore((state) => state.loading);
  const error = useSeriesStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";
  function updateEpisodePage(update: (current: number) => number) {
    setEpisodePagination((current) => ({
      seriesId: id ?? null,
      page: update(
        current.seriesId === (id ?? null) ? current.page : 1,
      ),
    }));
  }

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getEpisodePreview(id)
      .then((providers) => {
        if (active) setEpisodePreview({ seriesId: id, providers });
      })
      .catch((cause: unknown) => {
        console.warn("Could not load the quick episode preview.", cause);
      });
    void loadSeries(id);
    void loadEpisodes(id);
    return () => {
      active = false;
    };
  }, [id, loadEpisodes, loadSeries]);

  if (loading || (!selectedSeries && !error)) {
    return (
      <main className="page-shell">
        <DetailPageSkeleton />
      </main>
    );
  }
  if (error) return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p role="alert">{t("seriesLoadError", { detail: error })}</p></main>;
  if (!selectedSeries) return <main className="page-shell"><Seo title={t("seoLoadingTitle")} description="" noIndex /><p>{t("seriesNotFound")}</p></main>;

  const title =
    (language.startsWith("en")
      ? selectedSeries.title.english
      : selectedSeries.title.romaji) ??
    selectedSeries.title.romaji ??
    selectedSeries.title.english ??
    selectedSeries.title.native ??
    `Series ${selectedSeries.id}`;
  const description = formatDescription(selectedSeries.description);
  const alternateTitles = [
    selectedSeries.title.romaji,
    selectedSeries.title.native,
    selectedSeries.title.english,
  ].filter(
    (value): value is string => Boolean(value && value !== title),
  );
  const seriesPoster =
    selectedSeries.coverImage?.extraLarge ??
    selectedSeries.coverImage?.large ??
    undefined;
  const seasonOptions = [
    {
      id: selectedSeries.id,
      title,
      format: selectedSeries.format,
      seasonYear: selectedSeries.seasonYear,
    },
    ...(selectedSeries.relations ?? [])
      .filter(
        (relation) =>
          relation.type === "ANIME" &&
          (relation.relationType === "PREQUEL" ||
            relation.relationType === "SEQUEL") &&
          (relation.format === "TV" || relation.format === "ONA"),
      )
      .map((relation) => ({
        id: relation.id,
        title: relation.title,
        format: relation.format,
        seasonYear: relation.seasonYear,
      })),
  ]
    .filter(
      (option, index, list) =>
        list.findIndex((candidate) => candidate.id === option.id) === index,
    )
    .sort(
      (first, second) =>
        (first.seasonYear ?? first.id) - (second.seasonYear ?? second.id),
    );
  const detailRecommendations = (selectedSeries.recommendations ?? [])

    .slice(0, 12);
  const seoFacts = [
    selectedSeries.genres?.length
      ? `${t("genre")}: ${selectedSeries.genres.join(", ")}`
      : "",
    selectedSeries.status ? `${t("status")}: ${selectedSeries.status}` : "",
    selectedSeries.episodes != null
      ? `${t("episodes")}: ${selectedSeries.episodes}`
      : "",
  ].filter(Boolean);
  const seoDescription = description || seoFacts.join(" · ");
  const hasFullEpisodeData = fullEpisodeProviders.some((provider) =>
    audioTypes.some((audio) => (provider.episodes?.[audio]?.length ?? 0) > 0),
  );
  const matchingPreview =
    episodePreview && episodePreview.seriesId === id
      ? episodePreview.providers
      : [];
  const episodeProviders = hasFullEpisodeData
    ? fullEpisodeProviders
    : matchingPreview;
  const availableProviders = episodeProviders.filter((provider) =>
    audioTypes.some((audio) => (provider.episodes?.[audio]?.length ?? 0) > 0),
  );
  const episodeChoicesById = new Map<number, EpisodeChoice>();
  for (const provider of availableProviders) {
    for (const audio of audioTypes) {
      for (const episode of provider.episodes?.[audio] ?? []) {
        const choice = episodeChoicesById.get(episode.number) ?? {
          number: episode.number,
          candidates: [],
        };
        if (
          !choice.candidates.some(
            (candidate) =>
              candidate.provider === provider.name &&
              candidate.episode.audio === episode.audio,
          )
        ) {
          choice.candidates.push({ provider: provider.name, episode });
        }
        episodeChoicesById.set(episode.number, choice);
      }
    }
  }
  const episodeChoices = [...episodeChoicesById.values()].sort(
    (first, second) => second.number - first.number,
  );
  const episodePageCount = Math.ceil(episodeChoices.length / episodesPerPage);
  const visibleEpisodeChoices = episodeChoices.slice(
    (episodePage - 1) * episodesPerPage,
    episodePage * episodesPerPage,
  );
  return (
    <main className="page-shell">
      <Seo
        title={t("seoAnimeDetailTitle", { title })}
        description={seoDescription}
        image={seriesPoster}
        pageType="TVSeries"
        structuredData={{
          name: title,
          ...(description ? { description } : {}),
          ...(seriesPoster ? { image: seriesPoster } : {}),
          ...(selectedSeries.genres?.length
            ? { genre: selectedSeries.genres }
            : {}),
          ...(selectedSeries.episodes != null
            ? { numberOfEpisodes: selectedSeries.episodes }
            : {}),
          ...(selectedSeries.startDate?.year
            ? { datePublished: String(selectedSeries.startDate.year) }
            : {}),
        }}
        breadcrumbs={[
          { name: "OtakuVerse", path: "/" },
          { name: t("anime"), path: "/animes" },
          { name: title },
        ]}
      />
      <div className="media-detail__hero anime-detail__hero">
        {(selectedSeries.coverImage?.extraLarge ||
          selectedSeries.coverImage?.large) && (
          <img
            src={
              selectedSeries.coverImage.extraLarge ??
              selectedSeries.coverImage.large ??
              undefined
            }
            alt={title}
            loading="lazy"
            decoding="async"
          />
        )}
        <div className="media-detail__content">
          <div className="anime-detail__title-row">
            <h1>{title}</h1>
            {selectedSeries.status && (
              <span className="anime-detail__status" aria-label={t("status")}>
                {selectedSeries.status}
              </span>
            )}
          </div>
          {alternateTitles.length > 0 && (
            <p className="media-detail__alternate-title">
              {alternateTitles.join(" · ")}
            </p>
          )}
          {description && (
            <section>
              <h2>{t("synopsis")}</h2>
              <p className="media-detail__synopsis">{description}</p>
            </section>
          )}
          {selectedSeries.genres && selectedSeries.genres.length > 0 && (
            <dl>
              <div className="media-detail__metadata--inline">
                <dt>{t("genre")}</dt>
                <dd>{selectedSeries.genres.join(" · ")}</dd>
              </div>
            </dl>
          )}
          {seasonOptions.length > 1 && (
            <section className="media-detail__seasons" aria-label={t("seasons")}>
              <h2>{t("seasons")}</h2>
              <div className="media-detail__season-buttons">
                {seasonOptions.map((season, index) => (
                  <button
                    key={season.id}
                    type="button"
                    className="media-detail__season-button"
                    aria-current={season.id === selectedSeries.id ? "page" : undefined}
                    onClick={() =>
                      navigate(
                        `/animes/${encodeURIComponent(season.title)}/series/${season.id}`,
                      )
                    }
                  >
                    {t("seasonNumber", { number: index + 1 })}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <section id="episode-list">
        <h2>{t("episodes")}</h2>
        {episodesLoading && episodeChoices.length === 0 ? (
          <ChapterListSkeleton count={5} />
        ) : episodesError && episodeChoices.length === 0 ? (
          <p role="status">{t("catalogUnavailable")}</p>
        ) : episodeChoices.length > 0 ? (
          <>
            {episodesLoading && (
              <p role="status">{t("loadingChapters")}</p>
            )}
            <ol className="anime-episode-grid">
              {visibleEpisodeChoices.map((choice) => {
                const versions = choice.candidates.filter(
                  (candidate) => candidate.episode.audio !== "raw",
                );
                const subtitledVersions = versions.filter(
                  (candidate) => candidate.episode.audio === "sub",
                );
                const episodeCandidate =
                  subtitledVersions.find(
                    (candidate) => candidate.provider === "animegg",
                  ) ??
                  subtitledVersions.find(
                    (candidate) => candidate.provider === "reanime",
                  ) ??
                  subtitledVersions[0] ??
                  versions.find((candidate) => candidate.provider === "animegg") ??
                  versions[0] ??
                  null;
                if (!episodeCandidate) return null;
                const episodeAirDate =
                  episodeCandidate.episode.airDate ??
                  (selectedSeries.nextAiringEpisode?.episode === choice.number
                    ? new Date(
                        selectedSeries.nextAiringEpisode.airingAt * 1000,
                      ).toISOString()
                    : null);

                return (
                  <li key={choice.number}>
                    <article className="anime-episode-card anime-episode-card--selectable">
                      <Link
                        className="anime-episode-card__select"
                        to={
                          `/animes/${encodeURIComponent(title)}/series/${selectedSeries.id}` +
                          `/episode/${episodeCandidate.provider}/${episodeCandidate.episode.audio}/${choice.number}`
                        }
                        aria-label={t("playEpisode", { number: choice.number })}
                      >
                        <div className="anime-episode-card__thumbnail">
                          {(episodeCandidate.episode.image || seriesPoster) && (
                            <img
                              src={episodeCandidate.episode.image ?? seriesPoster}
                              alt=""
                              loading="lazy"
                              decoding="async"
                            />
                          )}
                          <span className="anime-episode-card__details">
                            <strong>{t("episode", { number: choice.number })}</strong>
                            {episodeAirDate && (
                              <time dateTime={episodeAirDate}>
                                {formatAirDate(episodeAirDate, language)}
                              </time>
                            )}
                          </span>
                        </div>
                      </Link>
                    </article>
                  </li>
                );
              })}
            </ol>
            {episodePageCount > 1 && (
              <nav
                className="media-catalog__pagination"
                aria-label={t("episodes")}
              >
                <button
                  type="button"
                  disabled={episodePage <= 1}
                  onClick={() => {
                    updateEpisodePage((current) => current - 1);
                    document.getElementById("episode-list")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("previousPage")}
                </button>
                <span>
                  {t("pageOf", { page: episodePage, total: episodePageCount })}
                </span>
                <button
                  type="button"
                  disabled={episodePage >= episodePageCount}
                  onClick={() => {
                    updateEpisodePage((current) => current + 1);
                    document.getElementById("episode-list")?.scrollIntoView({
                      behavior: "smooth",
                      block: "start",
                    });
                  }}
                >
                  {t("nextPage")}
                </button>
              </nav>
            )}
          </>
        ) : (
          <p>{t("noEpisodeList")}</p>
        )}
      </section>

      {detailRecommendations.length > 0 && (
          <section>
            <Carousel
              label={t("recommendations")}
              heading={t("recommendations")}
              previousLabel={t("carouselPrevious")}
              nextLabel={t("carouselNext")}
            >
              {detailRecommendations.map((recommendation) => {
                const recommendationTitle =
                  recommendation.title || `Series ${recommendation.id}`;
                return (
                  <MediaCard
                    key={recommendation.id}
                    title={recommendationTitle}
                    image={recommendation.poster}
                    posterOnly
                    to={`/animes/${encodeURIComponent(recommendationTitle)}/series/${recommendation.id}`}
                  />
                );
              })}
            </Carousel>
          </section>
        )}
    </main>
  );
}

export default AnimeDetails;