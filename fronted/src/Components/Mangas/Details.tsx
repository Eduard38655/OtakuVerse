import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MangaCategory } from "../../api/manga.api";
import { useMangaStore } from "../../store/useManga.store";
import Recomendaciones from "./Recomendaciones";
const mangaCategories: readonly MangaCategory[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

const statusTranslations: Record<string, string> = {
  ongoing: "statusOngoing",
  completed: "statusCompleted",
  hiatus: "statusHiatus",
  cancelled: "statusCancelled",
};

function isMangaCategory(value: string | null): value is MangaCategory {
  return mangaCategories.some((category) => category === value);
}

function ProfileDetails() {
  const { nombre, id } = useParams<{ nombre: string; id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const mangaDetails = useMangaStore((state) => state.mangaDetails);
  const manga = useMangaStore((state) => state.selectedManga);
  const chapters = useMangaStore((state) => state.mangaChapterList);
  const loading = useMangaStore((state) => state.loading);
  const error = useMangaStore((state) => state.error);
  const language = i18n.resolvedLanguage ?? "en";
  const requestedCategory = searchParams.get("type");
  const category = isMangaCategory(requestedCategory)
    ? requestedCategory
    : "manga";

  useEffect(() => {
    const slug = nombre ?? id;
    if (slug) void mangaDetails(slug, language);
  }, [id, language, mangaDetails, nombre]);

  if (loading) return <p>{t("loadingManga")}</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!manga) return <p>{t("mangaNotFound")}</p>;

  return (
    <main>
      <Link to={`/${category}`}>{t("backToMangas")}</Link>
      <h1>{manga.title}</h1>
      {manga.thumbnail && <img src={manga.thumbnail} alt={manga.title} />}
      <dl>
        <div>
          <dt>{t("type")}</dt>
          <dd>{t(category)}</dd>
        </div>
        {manga.status && (
          <div>
            <dt>{t("status")}</dt>
            <dd>
              {statusTranslations[manga.status.toLowerCase()]
                ? t(statusTranslations[manga.status.toLowerCase()])
                : manga.status}
            </dd>
          </div>
        )}
        {manga.views !== undefined && (
          <div>
            <dt>{t("views")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.views)}</dd>
          </div>
        )}
        {manga.bookmark !== undefined && (
          <div>
            <dt>{t("favorites")}</dt>
            <dd>{new Intl.NumberFormat(language).format(manga.bookmark)}</dd>
          </div>
        )}
      </dl>
      {manga.description && (
        <section>
          <h2>{t("synopsis")}</h2>
          <p style={{ whiteSpace: "pre-line" }}>{manga.description}</p>
        </section>
      )}
      <h2>{t("chapters")} ({chapters.length})</h2>
      {chapters.length === 0 ? (
        <p>{t("noChapters")}</p>
      ) : (
        <ol>
          {chapters.map((chapter, index) => (
            <li key={`${chapter.number ?? "chapter"}-${index}`}>
              <strong>
                {chapter.number !== undefined
                  ? t("chapter", { number: chapter.number })
                  : chapter.title ?? t("chapter", { number: index + 1 })}
              </strong>
              {chapter.title && chapter.number !== undefined && (
                <span> — {chapter.title}</span>
              )}
              {chapter.translations.length > 0 && (
                <ul>
                  {chapter.translations.map((translation, translationIndex) => (
                    <li
                      key={`${translation.id_chapter}-${translation.language ?? translationIndex}`}
                    >
                      {translation.name ?? translation.id_chapter}
                      {translation.language && ` (${translation.language})`}
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/${encodeURIComponent(manga.title)}/read/${encodeURIComponent(translation.id_chapter)}/${encodeURIComponent(translation.name ?? chapter.title ?? t("chapter", { number: chapter.number ?? index + 1 }))}?type=${category}`,
                          )
                        }
                      >
                        {t("read")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      )}
      <Recomendaciones
        slug={nombre ?? id ?? ""}
        language={language}
        tipo={category}
      />
    </main>
  );
}

export default ProfileDetails;