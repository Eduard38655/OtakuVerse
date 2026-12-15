import type {
    SeriesEpisodePlayback,
    SeriesEpisodeProvider,
    SeriesEpisodeProviderName,
    SeriesEpisodeWatchAudio,
    SeriesEpisodesResponse,
    SeriesDetail,
    SeriesPage,
    SeriesRecommendationsPage,
} from "../interfaces/Series.interface";
import { cachedRequest } from "./request-cache";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:3001").replace(/\/$/, "");
const EPISODE_PROVIDERS: SeriesEpisodeProviderName[] = [
    "mkissa",
    "reanime",
    "anikoto",
    "animegg",
    "2dhive",
    "animenosub",
    "anizone",
    "aniwaves",
    "anibd",
    "senshi",
    "kaa",
    "animeonsen",
];
const episodeCache = new Map<
  string,
  { expiresAt: number; promise: Promise<SeriesEpisodeProvider[]> }
>();

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);

  if (!response.ok) {
    const message = (await response.text()).trim();
    throw new Error(message || `Error al consultar series (${response.status})`);
  }

  return (await response.json()) as T;
}

export function getRecentSeries(page = 1, perPage = 24): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(`/anime/miruro/recent?${params}`);
}

export function searchSeries(
  query: string,
  page = 1,
  perPage = 8,
): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(
    `/anime/miruro/search/${encodeURIComponent(query)}?${params}`,
  );
}

export function getPopularSeries(page = 1, perPage = 24): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesPage>(`/anime/miruro/popular?${params}`);
}

export function getFilteredSeries(
  page = 1,
  perPage = 24,
  filter: { genre?: string; tag?: string } = {},
): Promise<SeriesPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });
  if (filter.genre) params.set("genre", filter.genre);
  if (filter.tag) params.set("tag", filter.tag);

  return request<SeriesPage>(`/anime/miruro/filter?${params}`);
}

export function getSeriesDetails(id: number | string): Promise<SeriesDetail> {
  return request<SeriesDetail>(
    `/anime/miruro/info/${encodeURIComponent(id)}`,
  );
}
export async function getChapters(
  id: number | string,
): Promise<SeriesEpisodeProvider[]> {
  return cachedRequest(episodeCache, String(id), async () => {
    const response = await request<SeriesEpisodesResponse>(
      `/anime/anivexa/episodes/${encodeURIComponent(id)}`,
    );

    return EPISODE_PROVIDERS.flatMap((name) => {
      const provider = response[name];
      return provider ? [{ name, ...provider }] : [];
    });
  });
}

export function getEpisodePlayback(
  id: number | string,
  provider: SeriesEpisodeProviderName,
  audio: SeriesEpisodeWatchAudio,
  episodeNumber: number,
): Promise<SeriesEpisodePlayback> {
  const episodeSlug = `${provider}-${episodeNumber}`;
  return request<SeriesEpisodePlayback>(
    `/anime/anivexa/watch/${encodeURIComponent(provider)}/${encodeURIComponent(id)}/${audio}/${encodeURIComponent(episodeSlug)}`,
  );
}
 

export function getSeriesRecommendations(
  id: number | string,
  page = 1,
  perPage = 10,
): Promise<SeriesRecommendationsPage> {
  const params = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });

  return request<SeriesRecommendationsPage>(
    `/anime/miruro/recommendations/${encodeURIComponent(id)}?${params}`,
  );
}
