import { AniListError, descriptionOf, formatStatus, presentMedia, queryAniList } from "../lib/helpers";
import { MANGA_DETAIL_QUERY } from "../lib/queries";

export async function scrapeMangaDetail(id: number) {
  const data = await queryAniList(MANGA_DETAIL_QUERY, { id });
  const media = data.Media;
  if (!media) throw new AniListError("Manga not found", 404);

  const { title, poster, banner } = presentMedia(media);
  return {
    id: media.id,
    title,
    titleRomaji: media.title?.romaji || "",
    titleNative: media.title?.native || "",
    poster,
    banner,
    description: descriptionOf(media),
    status: formatStatus(media.status),
    format: media.format || "",
    chapters: media.chapters,
    volumes: media.volumes,
    genres: media.genres || [],
    averageScore: media.averageScore,
    countryOfOrigin: media.countryOfOrigin,
    source: media.source,
    startDate: media.startDate,
    endDate: media.endDate,
    siteUrl: media.siteUrl,
  };
}
