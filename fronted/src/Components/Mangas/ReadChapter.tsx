

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { MangaCategory } from "../../api/manga.api";
import { getMangaDetails } from "../../api/manga.api";
import type { MangaChapter } from "../../interfaces/manga.interface";
import { useMangaStore } from "../../store/useManga.store";

interface ChapterOption {
  id: string;
  title: string;
  label: string;
}

const mangaCategories: readonly MangaCategory[] = [
  "manga",
  "manhwa",
  "manhua",
  "comics",
];

function ReadChapter() {
  const { t, i18n } = useTranslation();
  const { nombre, id, chapter } = useParams<{
    nombre: string;
    id: string;
    chapter: string;
  }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const loadChapter = useMangaStore((state) => state.loadChapter);
  const selectedChapter = useMangaStore((state) => state.selectedChapter);
  const loading = useMangaStore((state) => state.loading);
  const error = useMangaStore((state) => state.error);
  const requestedCategory = searchParams.get("type");
  const category = mangaCategories.find(
    (mangaCategory) => mangaCategory === requestedCategory,
  ) ?? "manga";
  const [chapterList, setChapterList] = useState<MangaChapter[]>([]);
  const [chapterListError, setChapterListError] = useState<string | null>(null);

  useEffect(() => {
    if (id) void loadChapter(id);
  }, [id, loadChapter]);

  useEffect(() => {
    const selectedMangaId = selectedChapter?.title_id;
    if (selectedMangaId === undefined) return;
    const mangaId: string = selectedMangaId;

    let active = true;

    async function loadChapterList() {
      try {
        const language =
          selectedChapter?.chapter_language ?? i18n.resolvedLanguage ?? "en";
        const manga = await getMangaDetails(mangaId, language);
        if (active) {
          setChapterList(manga.chapters.all_chapters);
          setChapterListError(null);
        }
      } catch (cause: unknown) {
        if (active) {
          setChapterListError(
            cause instanceof Error ? cause.message : t("unknownError"),
          );
        }
      }
    }

    void loadChapterList();

    return () => {
      active = false;
    };
  }, [
    i18n.resolvedLanguage,
    selectedChapter?.chapter_language,
    selectedChapter?.title_id,
    t,
  ]);

  if (!id) return <p role="alert">{t("chapterNotFound")}</p>;
  if (loading) return <p>{t("loadingChapter")}</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!selectedChapter) return <p>{t("chapterNotFound")}</p>;

  const title =
    chapter ??
    t("chapter", { number: selectedChapter.chapter_number ?? "" });
  const chapterOptions: ChapterOption[] = chapterList.flatMap(
    (chapterItem, chapterIndex) =>
      chapterItem.translations.map((translation) => {
        const chapterTitle =
          translation.name ??
          chapterItem.title ??
          t("chapter", { number: chapterItem.number ?? chapterIndex + 1 });
        const chapterLabel =
          chapterItem.number !== undefined
            ? t("chapter", { number: chapterItem.number })
            : chapterTitle;

        return {
          id: translation.id_chapter,
          title: chapterTitle,
          label:
            chapterLabel === chapterTitle
              ? chapterLabel
              : `${chapterLabel} — ${chapterTitle}`,
        };
      }),
  );
  const selectedIndex = chapterOptions.findIndex((option) => option.id === id);
  const nextChapter =
    selectedIndex > 0 ? chapterOptions[selectedIndex - 1] : undefined;
  const previousChapter =
    selectedIndex >= 0 ? chapterOptions[selectedIndex + 1] : undefined;

  function navigateToChapter(option: ChapterOption) {
    navigate(
      `/${encodeURIComponent(nombre ?? "")}/read/${encodeURIComponent(option.id)}/${encodeURIComponent(option.title)}?type=${category}`,
    );
  }

  return (
    <main>
      <Link to={`/${category}`}>{t("backToMangas")}</Link>
      <h1>{title}</h1>
      {chapterListError && <p role="alert">{chapterListError}</p>}
      <div>
        <button
          type="button"
          disabled={!nextChapter}
          onClick={() => nextChapter && navigateToChapter(nextChapter)}
        >
          {t("nextChapter")}
        </button>
        <select
          aria-label={t("selectChapter")}
          value={id}
          onChange={(event) => {
            const option = chapterOptions.find(
              (chapterOption) => chapterOption.id === event.target.value,
            );
            if (option) navigateToChapter(option);
          }}
        >
          <option value="" disabled>
            {t("selectChapter")}
          </option>
          {chapterOptions.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={!previousChapter}
          onClick={() =>
            previousChapter && navigateToChapter(previousChapter)
          }
        >
          {t("previousChapter")}
        </button>
      </div>
      {selectedChapter.chapter_volume && (
        <p>
          {t("volume")}: {selectedChapter.chapter_volume}
        </p>
      )}
      {selectedChapter.chapter_language && (
        <p>
          {t("language")}: {selectedChapter.chapter_language}
        </p>
      )}
      {selectedChapter.images.map((image, index) => (
        <img
          key={image}
          src={image}
          alt={`${title} — ${t("pageNumber", { number: index + 1 })}`}
          loading="lazy"
        />
      ))}
    </main>
  );
}

export default ReadChapter;