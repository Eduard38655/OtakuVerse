import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import type { MangaCategory } from "../../api/manga.api";
import { useMangaStore } from "../../store/useManga.store";

interface RecomendacionesProps {
  slug: string;
  language: string;
  tipo: MangaCategory;
}

function Recomendaciones({ slug, language, tipo }: RecomendacionesProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const loadRecomendaciones = useMangaStore(
    (state) => state.mangaRecomendaciones,
  );
  const recommendations = useMangaStore((state) => state.recomendations);
  const loading = useMangaStore((state) => state.recommendationsLoading);
  const error = useMangaStore((state) => state.recommendationsError);

  useEffect(() => {
    if (slug) void loadRecomendaciones(slug, language, tipo);
  }, [language, loadRecomendaciones, slug, tipo]);

  return (
    <section>
      <h2>{t("recommendations")}</h2>
      {loading && <p>{t("loadingRecommendations")}</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && recommendations.length === 0 && (
        <p>{t("noRecommendations")}</p>
      )}
      <ul>
        {recommendations.map((manga) => (
          <li key={manga._id}>
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/${encodeURIComponent(manga.slug ?? manga._id)}/details/${encodeURIComponent(manga._id)}?type=${tipo}`,
                )
              }
            >
              {manga.thumbnail && (
                <img src={manga.thumbnail} alt={manga.title} />
              )}
              {manga.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Recomendaciones;