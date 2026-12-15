import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { SeriesEpisodeAudio } from "../../interfaces/Series.interface";
import { useSeriesStore } from "../../store/useSeries.store";

const audioTypes: SeriesEpisodeAudio[] = ["sub", "dub", "raw"];
const audioLabelKeys: Record<SeriesEpisodeAudio, string> = {
  sub: "audioSub",
  dub: "audioDub",
  raw: "audioRaw",
};

function formatAirDate(value: string, language: string): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language, { dateStyle: "medium" }).format(date);
}

function AnimeDetails() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { t, i18n } = useTranslation();
  const [selectedStreamIndex, setSelectedStreamIndex] = useState(0);
  const autoPlayRequest = useRef("");
  const loadSeries = useSeriesStore((state) => state.getSeriesDetails);
  const loadEpisodes = useSeriesStore((state) => state.getChapters);
  const playEpisode = useSeriesStore((state) => state.playEpisode);
  const selectedSeries = useSeriesStore((state) => state.selectedSeries);
  const episodeProviders = useSeriesStore((state) => state.episodeProviders);
  const selectedEpisode = useSeriesStore((state) => state.selectedEpisode);
  const selectedEpisodeProvider = useSeriesStore(
    (state) => state.selectedEpisodeProvider,
  );
  const episodePlayback = useSeriesStore((state) => state.episodePlayback);
  const episodesLoading = useSeriesStore((state) => state.episodesLoading);
  const playbackLoading = useSeriesStore((state) => state.playbackLoading);
  const episodesError = useSeriesStore((state) => state.episodesError);
  const playbackError = useSeriesStore((state) => state.playbackError);
  const loading = useSeriesStore((state) => state.loading);
  const error = useSeriesStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";

  useEffect(() => {
    if (id) {
      void loadSeries(id);
      void loadEpisodes(id);
    }
  }, [id, loadEpisodes, loadSeries]);

  useEffect(() => {
    if (!id || episodeProviders.length === 0) return;
    const providerName = searchParams.get("provider");
    const audio = searchParams.get("audio");
    const episodeNumber = Number(searchParams.get("episode"));
    if (
      !providerName ||
      (audio !== "sub" && audio !== "dub") ||
      !Number.isFinite(episodeNumber)
    ) {
      return;
    }

    const requestKey = `${id}:${providerName}:${audio}:${episodeNumber}`;
    if (autoPlayRequest.current === requestKey) return;
    const provider = episodeProviders.find(
      (candidate) => candidate.name === providerName,
    );
    const episode = provider?.episodes?.[audio]?.find(
      (candidate) => candidate.number === episodeNumber,
    );
    if (!provider || !episode) return;

    autoPlayRequest.current = requestKey;
    void playEpisode(id, provider.name, episode);
  }, [episodeProviders, id, playEpisode, searchParams]);

  if (loading) return <p>{t("loadingSeries")}</p>;
  if (error) return <p role="alert">{t("seriesLoadError", { detail: error })}</p>;
  if (!selectedSeries) return <p>{t("seriesNotFound")}</p>;

  const title =
    (language.startsWith("en")
      ? selectedSeries.title.english
      : selectedSeries.title.romaji) ??
    selectedSeries.title.romaji ??
    selectedSeries.title.english ??
    selectedSeries.title.native ??
    `Series ${selectedSeries.id}`;
  const trailerUrl =
    selectedSeries.trailer?.site?.toLowerCase() === "youtube" &&
    selectedSeries.trailer.id
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(selectedSeries.trailer.id)}`
      : null;
  const description = selectedSeries.description?.replace(
    /<br\s*\/?>/gi,
    "\n",
  );
  const episodes = selectedSeries.streamingEpisodes ?? [];
  const availableProviders = episodeProviders.filter((provider) =>
    audioTypes.some((audio) => (provider.episodes?.[audio]?.length ?? 0) > 0),
  );
  const streams = episodePlayback?.streams ?? [];
  const selectedStream = streams[selectedStreamIndex] ?? streams[0];

  return (
    <main>
      <Link to="/animes">{t("backToSeries")}</Link>
      <h1>{title}</h1>
      {selectedSeries.coverImage?.large && (
        <img src={selectedSeries.coverImage.large} alt={title} />
      )}
      {description && <p style={{ whiteSpace: "pre-line" }}>{description}</p>}
      <dl>
        {selectedSeries.format && (
          <div>
            <dt>{t("type")}</dt>
            <dd>{selectedSeries.format}</dd>
          </div>
        )}
        {selectedSeries.episodes != null && (
          <div>
            <dt>{t("episodes")}</dt>
            <dd>
              {new Intl.NumberFormat(language).format(selectedSeries.episodes)}
            </dd>
          </div>
        )}
        {selectedSeries.status && (
          <div>
            <dt>{t("status")}</dt>
            <dd>{selectedSeries.status}</dd>
          </div>
        )}
      </dl>

      <section id="episodes">
        <h2>{t("videoOptions")}</h2>
        {trailerUrl && (
          <p>
            <a href={trailerUrl} target="_blank" rel="noopener noreferrer">
              {t("watchTrailer")}
            </a>
          </p>
        )}
        {episodes.length > 0 ? (
          <ol>
            {episodes.map((episode, index) => (
              <li key={`${episode.url}-${index}`}>
                <article>
                  {episode.thumbnail && (
                    <img
                      src={episode.thumbnail}
                      alt=""
                      loading="lazy"
                    />
                  )}
                  <h3>{episode.title || t("episode", { number: index + 1 })}</h3>
                  <a
                    href={episode.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("watchOnSite", {
                      site: episode.site ?? t("videoProvider"),
                    })}
                  </a>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <p>{t("noEpisodeSources")}</p>
        )}
      </section>

      <section>
        <h2>{t("episodes")}</h2>
        {episodesLoading ? (
          <p>{t("loadingEpisodes")}</p>
        ) : episodesError ? (
          <p role="alert">
            {t("episodesLoadError", { detail: episodesError })}
          </p>
        ) : availableProviders.length > 0 ? (
          availableProviders.map((provider) => (
            <section key={provider.name}>
              <h3>{provider.name}</h3>
              {audioTypes.map((audio) => {
                const providerEpisodes = provider.episodes?.[audio] ?? [];
                if (providerEpisodes.length === 0) return null;

                return (
                  <section key={audio}>
                    <h4>{t(audioLabelKeys[audio])}</h4>
                    <ol>
                      {providerEpisodes.map((episode) => (
                        <li key={episode.id}>
                          {episode.image && (
                            <img
                              src={episode.image}
                              alt=""
                              loading="lazy"
                            />
                          )}
                          <strong>
                            {t("episode", { number: episode.number })}
                          </strong>
                          {episode.title && <span> — {episode.title}</span>}
                          {episode.airDate && (
                            <time dateTime={episode.airDate}>
                              {" "}
                              · {formatAirDate(episode.airDate, language)}
                            </time>
                          )}
                          {episode.audio === "raw" ? (
                            <p>{t("rawAudioUnavailable")}</p>
                          ) : (
                            <button
                              type="button"
                              aria-pressed={
                                selectedEpisode?.id === episode.id &&
                                selectedEpisodeProvider === provider.name
                              }
                              onClick={() => {
                                setSelectedStreamIndex(0);
                                void playEpisode(
                                  selectedSeries.id,
                                  provider.name,
                                  episode,
                                );
                              }}
                            >
                              {t("playEpisode", { number: episode.number })}
                            </button>
                          )}
                        </li>
                      ))}
                    </ol>
                  </section>
                );
              })}
            </section>
          ))
        ) : (
          <p>{t("noEpisodeList")}</p>
        )}
      </section>

      {selectedEpisode && (
        <section>
          <h2>{t("nowPlayingEpisode", { number: selectedEpisode.number })}</h2>
          {playbackLoading && <p>{t("loadingVideo")}</p>}
          {playbackError && (
            <p role="alert">
              {t("episodePlaybackError", { detail: playbackError })}
            </p>
          )}
          {streams.length > 0 && (
            <>
              <div role="group" aria-label={t("videoOptions")}>
                {streams.map((stream, index) => (
                  <button
                    key={`${stream.server}-${stream.index}`}
                    type="button"
                    aria-pressed={selectedStreamIndex === index}
                    onClick={() => setSelectedStreamIndex(index)}
                  >
                    {stream.server}
                  </button>
                ))}
              </div>
              {selectedStream?.embed ? (
                <iframe
                  key={selectedStream.embed}
                  src={selectedStream.embed}
                  title={t("episodeVideoTitle", {
                    title,
                    number: selectedEpisode.number,
                  })}
                  width="100%"
                  height="480"
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                />
              ) : selectedStream ? (
                <video
                  key={selectedStream.proxiedUrl ?? selectedStream.url}
                  controls
                  src={selectedStream.proxiedUrl ?? selectedStream.url}
                />
              ) : null}
            </>
          )}
        </section>
      )}
    </main>
  );
}

export default AnimeDetails;