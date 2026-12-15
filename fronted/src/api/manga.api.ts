import type {
  Manga,
  MangaChapter,
  MangaChapterRead,
  MangaDetail,
  MangaGenre,
} from "../interfaces/manga.interface";
import { cachedRequest } from "./request-cache";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:3001").replace(/\/$/, "");

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);
  const result = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !result.success) {
    throw new Error(result.message ?? `Error al consultar mangas (${response.status})`);
  }

  return result.data;
}

interface MangaList {
  data: Manga[];
  pagination?: {
    page?: number;
    limit?: number;
    total?: number;
    total_pages?: number;
  };
}

export type MangaCategory = "manga" | "manhwa" | "manhua" | "comics";

export interface MangaCatalogPage {
  mangas: Manga[];
  page: number;
  totalPages: number;
  total: number;
}

const categoryLanguages: Record<MangaCategory, string[]> = {
  manga: ["ja", "jp"],
  manhwa: ["ko", "kr"],
  manhua: ["cn", "zh"],
  comics: ["en"],
};
const latestChapterCache = new Map<
  string,
  { expiresAt: number; promise: Promise<MangaChapter[]> }
>();

export async function getPopularMangas(
  type: MangaCategory,
  limit = 8,
): Promise<Manga[]> {
  const params = new URLSearchParams({
    type,
    limit: String(Math.min(limit * 4, 100)),
  });
  const result = await request<MangaList>(`/manga/mangaball/popular?${params}`);
  return result.data
    .filter((manga) => manga.is18plus === false)
    .slice(0, limit);
}

export async function getRecommendedMangas(
  type: MangaCategory,
  limit = 8,
): Promise<Manga[]> {
  const allowedLanguages = categoryLanguages[type];
  const params = new URLSearchParams({ type, limit: "100" });
  const recommendations = await request<MangaList>(
    `/manga/mangaball/recommendation?${params}`,
  );
  return recommendations.data
    .filter(
      (manga) =>
        manga.is18plus === false &&
        allowedLanguages.includes(manga.originalLanguage?.toLowerCase() ?? ""),
    )
    .slice(0, limit);
}

export async function getMangaTags(): Promise<MangaGenre[]> {
  const result = await request<{
    data: Record<string, MangaGenre[]>;
  }>("/manga/mangaball/tags");

  return ["genre", "theme"].flatMap((group) =>
    (result.data[group] ?? []).map((tag) => ({ ...tag, group })),
  );
}

export async function getMangaCatalogPage(
  type: MangaCategory,
  page = 1,
  limit = 24,
  tagId?: string,
): Promise<MangaCatalogPage> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  let path = `/manga/mangaball/${type}`;
  if (tagId) {
    params.set("original_lang", type);
    params.set("tag_included", tagId);
    path = "/manga/mangaball/filters";
  }

  const result = await request<MangaList>(`${path}?${params}`);
  return {
    mangas: result.data.filter((manga) => manga.is18plus === false),
    page: result.pagination?.page ?? page,
    totalPages: result.pagination?.total_pages ?? page,
    total: result.pagination?.total ?? result.data.length,
  };
}

export async function getLatestMangas(
  page = 1,
  limit = 24,
  type?: MangaCategory,
): Promise<Manga[]> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(type ? 100 : limit),
  });
  const result = await request<MangaList>(`/manga/mangaball/latest?${params}`);
  if (!type) return result.data;

  return result.data
    .filter((manga) =>
      categoryLanguages[type].includes(manga.originalLanguage?.toLowerCase() ?? ""),
    )
    .slice(0, limit);
}

export async function searchMangas(
  query: string,
  page = 1,
  limit = 24,
): Promise<Manga[]> {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    limit: String(limit),
  });
  const result = await request<MangaList>(`/manga/mangaball/search?${params}`);
  return result.data;
}

export function getMangaDetails(
  slug: string,
  language = "en",
): Promise<MangaDetail> {
  const params = new URLSearchParams({ lang: language });
  return request<MangaDetail>(
    `/manga/mangaball/detail/${encodeURIComponent(slug)}?${params}`,
  );
}

export function getLatestChapters(
  mangaId: string,
  limit = 3,
  language = "all",
): Promise<MangaChapter[]> {
  const params = new URLSearchParams({
    limit: String(limit),
    lang: language,
  });
  return cachedRequest(
    latestChapterCache,
    `${mangaId}:${limit}:${language}`,
    () =>
      request<MangaChapter[]>(
        `/manga/mangaball/latest-chapters/${encodeURIComponent(mangaId)}?${params}`,
      ),
  );
}

export function getBrowseMangas(
  type: MangaCategory,
  page = 1,
  limit = 100,
): Promise<Manga[]> {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return request<MangaList>(`/manga/mangaball/${type}?${params}`)
    .then((result) => result.data);
}

export function getChapterRead(chapterId: string): Promise<MangaChapterRead> {
  return request<MangaChapterRead>(
    `/manga/mangaball/read/${encodeURIComponent(chapterId)}`,
  );
}



