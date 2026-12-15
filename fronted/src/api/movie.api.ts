export interface Movie {
  id: number;
  title: string;
  poster?: string;
  banner?: string;
  type?: string;
  episodes?: number | null;
  status?: string;
}

export interface MovieDetail extends Movie {
  titleRomaji?: string;
  titleNative?: string;
  description?: string;
  duration?: number;
  genres?: string[];
  averageScore?: number;
  trailer?: {
    id?: string | null;
    site?: string | null;
  } | null;
}

export interface MovieSearchResult {
  id: number;
  title: string;
  coverImage?: {
    large?: string | null;
    extraLarge?: string | null;
  } | null;
  format?: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  error?: string;
  data: T;
}

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:3001").replace(/\/$/, "");

export async function getPopularMovies(): Promise<Movie[]> {
  const response = await fetch(`${API_URL}/meta/anilist/popular-movies`);
  const result = (await response.json()) as ApiResponse<Movie[]>;

  if (!response.ok || !result.success) {
    throw new Error(result.error ?? `Error al consultar películas (${response.status})`);
  }

  return result.data;
}

export async function getMovieDetails(id: number | string): Promise<MovieDetail> {
  const response = await fetch(
    `${API_URL}/meta/anilist/anime/${encodeURIComponent(id)}`,
  );
  const result = (await response.json()) as ApiResponse<MovieDetail>;

  if (!response.ok || !result.success) {
    throw new Error(result.error ?? `Error al consultar la película (${response.status})`);
  }

  return result.data;
}

export async function searchMovies(query: string): Promise<MovieSearchResult[]> {
  const params = new URLSearchParams({ page: "1", perPage: "8" });
  const response = await fetch(
    `${API_URL}/meta/anilist/search/${encodeURIComponent(query)}?${params}`,
  );
  const result = (await response.json()) as ApiResponse<{
    results: MovieSearchResult[];
  }>;

  if (!response.ok || !result.success) {
    throw new Error(result.error ?? `Error al buscar películas (${response.status})`);
  }

  return result.data.results.filter(
    (movie) => movie.format?.toLowerCase() === "movie",
  );
}
