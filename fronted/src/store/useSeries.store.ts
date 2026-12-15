import { create } from "zustand";
import {
  getChapters as fetchSeriesChapters,
  getEpisodePlayback,
  getRecentSeries,
  getSeriesDetails,
  getSeriesRecommendations,
} from "../api/series.api";
import type {
  Series,
  SeriesDetail,
  SeriesEpisode,
  SeriesEpisodePlayback,
  SeriesEpisodeProvider,
  SeriesEpisodeProviderName,
  SeriesRecommendation,
} from "../interfaces/Series.interface";

interface SeriesStoreState {
  seriesList: Series[];
  selectedSeries: SeriesDetail | null;
  episodeProviders: SeriesEpisodeProvider[];
  selectedEpisode: SeriesEpisode | null;
  selectedEpisodeProvider: SeriesEpisodeProviderName | null;
  episodePlayback: SeriesEpisodePlayback | null;
  recommendations: SeriesRecommendation[];
  page: number;
  perPage: number;
  total: number;
  hasNextPage: boolean;
  loading: boolean;
  episodesLoading: boolean;
  playbackLoading: boolean;
  error: string | null;
  episodesError: string | null;
  playbackError: string | null;
  getRecentSeries: (page?: number, perPage?: number) => Promise<void>;
  getSeriesDetails: (id: number | string) => Promise<void>;
  getRecommendations: (
    id: number | string,
    page?: number,
    perPage?: number,
  ) => Promise<void>;
  getChapters: (id: number | string) => Promise<void>;
  playEpisode: (
    id: number | string,
    provider: SeriesEpisodeProviderName,
    episode: SeriesEpisode,
  ) => Promise<void>;
}

let playbackRequestVersion = 0;

export const useSeriesStore = create<SeriesStoreState>((set) => ({
  seriesList: [],
  selectedSeries: null,
  episodeProviders: [],
  selectedEpisode: null,
  selectedEpisodeProvider: null,
  episodePlayback: null,
  recommendations: [],
  page: 1,
  perPage: 24,
  total: 0,
  hasNextPage: false,
  loading: false,
  episodesLoading: false,
  playbackLoading: false,
  error: null,
  episodesError: null,
  playbackError: null,

  getRecentSeries: async (page = 1, perPage = 24) => {
    set({ loading: true, error: null });
    try {
      const result = await getRecentSeries(page, perPage);
      set({
        seriesList: result.results,
        page: result.page,
        perPage: result.perPage,
        total: result.total,
        hasNextPage: result.hasNextPage,
        loading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },

  getSeriesDetails: async (id) => {
    set({
      loading: true,
      error: null,
      selectedSeries: null,
      recommendations: [],
    });
    try {
      const series = await getSeriesDetails(id);
      set({ selectedSeries: series, loading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },

  getRecommendations: async (id, page = 1, perPage = 10) => {
    set({ loading: true, error: null });
    try {
      const result = await getSeriesRecommendations(id, page, perPage);
      set({ recommendations: result.recommendations, loading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Error desconocido",
        loading: false,
      });
    }
  },


  getChapters: async (id) => {
    playbackRequestVersion += 1;
    set({
      episodeProviders: [],
      selectedEpisode: null,
      selectedEpisodeProvider: null,
      episodePlayback: null,
      episodesLoading: true,
      episodesError: null,
      playbackLoading: false,
      playbackError: null,
    });
    try {
      const providers = await fetchSeriesChapters(id);
      set({ episodeProviders: providers, episodesLoading: false });
    } catch (error) {
      set({
        episodesError:
          error instanceof Error ? error.message : "Error desconocido",
        episodesLoading: false,
      });
    }
  },

  playEpisode: async (id, provider, episode) => {
    const requestVersion = ++playbackRequestVersion;
    set({
      selectedEpisode: episode,
      selectedEpisodeProvider: provider,
      episodePlayback: null,
      playbackLoading: true,
      playbackError: null,
    });

    if (episode.audio === "raw") {
      set({
        playbackLoading: false,
        playbackError: "No hay una fuente de video disponible para audio original.",
      });
      return;
    }

    try {
      const playback = await getEpisodePlayback(
        id,
        provider,
        episode.audio,
        episode.number,
      );
      if (requestVersion !== playbackRequestVersion) return;
      if (!playback.streams?.length) {
        throw new Error(playback.error ?? "No se encontraron fuentes de video.");
      }
      set({ episodePlayback: playback, playbackLoading: false });
    } catch (error) {
      if (requestVersion !== playbackRequestVersion) return;
      set({
        playbackError:
          error instanceof Error ? error.message : "Error desconocido",
        playbackLoading: false,
      });
    }
  },
}));
