import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getComingSoonMedia } from "../../api/series.api";
import type { ComingSoonMedia } from "../../interfaces/Series.interface";
import { SkeletonBlock } from "./LoadingSkeleton";

function ComingSoonCarousel({
  items,
  language,
}: {
  items: ComingSoonMedia[];
  language: string;
}) {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const current = items[activeIndex];

  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = window.setInterval(
      () => setActiveIndex((index) => (index + 1) % items.length),
      6500,
    );
    return () => window.clearInterval(timer);
  }, [items.length]);

  if (!current) return null;

  const title = current.title;
  const titleCharacters = Array.from(title);
  const displayTitle =
    titleCharacters.length > 34
      ? `${titleCharacters.slice(0, 31).join("").trimEnd()}...`
      : title;
  const normalizedDescription =
    current.description?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() ??
    "";
  const descriptionCharacters = Array.from(normalizedDescription);
  const description =
    descriptionCharacters.length > 380
      ? `${descriptionCharacters.slice(0, 377).join("").trimEnd()}...`
      : normalizedDescription;
  const releaseDate = current.startDate?.year
    ? current.startDate.day && current.startDate.month
      ? new Intl.DateTimeFormat(language, { dateStyle: "long" }).format(
          new Date(
            current.startDate.year,
            current.startDate.month - 1,
            current.startDate.day,
          ),
        )
      : current.startDate.month
        ? new Intl.DateTimeFormat(language, {
            month: "long",
            year: "numeric",
          }).format(new Date(current.startDate.year, current.startDate.month - 1))
        : String(current.startDate.year)
    : null;
  const contentCategory =
    current.contentType === "MANGA"
        ? current.type === "NOVEL" || current.type === "LIGHT_NOVEL"
          ? "lightNovels"
          : current.countryOfOrigin === "KR"
            ? "manhwa"
            : current.countryOfOrigin === "CN"
              ? "manhua"
              : current.countryOfOrigin === "US" || current.countryOfOrigin === "GB"
                ? "comics"
                : "manga"
        : "anime";
  const mangaRouteCategory =
    contentCategory === "lightNovels" ? "manga" : contentCategory;
  const statusLabel = current.status
    ? current.status.toLowerCase().includes("not yet") ||
      current.status.toLowerCase().includes("announced")
      ? t("statusAnnounced")
      : current.status.toLowerCase().includes("releasing")
        ? t("statusOngoing")
        : current.status.toLowerCase().includes("finished")
          ? t("statusCompleted")
          : current.status
    : null;
  const destination =
    current.contentType === "MANGA"
      ? `/${mangaRouteCategory}?search=${encodeURIComponent(title)}`
      : `/animes/${encodeURIComponent(title)}/series/${current.id}`;

  const changeSlide = (direction: -1 | 1) => {
    setActiveIndex(
      (index) => (index + direction + items.length) % items.length,
    );
  };

  return (
    <section
      className="coming-soon-hero relative left-1/2 mb-10 min-h-[430px] w-[calc(100vw-14rem)] -translate-x-1/2 overflow-hidden bg-slate-950 text-white max-[760px]:min-h-[460px] max-[760px]:w-screen"
      aria-label={t("comingSoon")}
    >
      <img
        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-60 blur-sm"
        src={current.banner || current.poster}
        alt=""
        aria-hidden="true"
      />
      {items.map((item, index) =>
        index !== activeIndex && index !== (activeIndex + 1) % items.length ? null : (
          <img
            key={item.id}
            className={`coming-soon-hero__art absolute inset-0 h-full w-full object-contain object-right transition-opacity duration-700 ${index === activeIndex ? "opacity-100" : "pointer-events-none opacity-0"}`}
            src={item.banner || item.poster}
            alt=""
            aria-hidden="true"
            loading={index === activeIndex ? "eager" : "lazy"}
          />
        ),
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/30 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/5" />
      <div
        key={current.id}
        className="coming-soon-hero__content flex flex-col justify-end animate-[fade-in_500ms_ease-out]"
      >
        <span className="mb-5 w-fit rounded-full border border-violet-300/40 bg-violet-500/20 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-violet-100 backdrop-blur">
          {t("comingSoon")} · {t(contentCategory)}
        </span>
        {statusLabel && (
          <p className="mb-3 text-sm font-semibold text-violet-100">
            {t("contentStatus")}: {statusLabel}
          </p>
        )}
        <h2
          className="mb-4 w-full text-4xl font-black leading-tight tracking-tight drop-shadow-lg md:text-6xl"
          aria-label={title}
          title={title}
        >
          {displayTitle}
        </h2>
        {description && (
          <p className="mb-5 w-full text-sm leading-7 text-white/85 drop-shadow md:text-base">
            {description}
          </p>
        )}
        {releaseDate && (
          <p className="mb-6 flex w-full items-center gap-2 text-sm font-semibold text-violet-100">
            <span aria-hidden="true">◷</span>
            {t("releaseDate")}: {releaseDate}
          </p>
        )}
        <Link
          className="coming-soon-hero__cta w-fit rounded-full bg-violet-500 px-6 py-3 font-bold !text-white no-underline shadow-lg shadow-violet-950/40 transition hover:scale-105 hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          to={destination}
        >
          {t("readNow")} <span aria-hidden="true">→</span>
        </Link>
      </div>
      {items.length > 1 && (
        <>
          <div className="absolute right-12 top-12 flex gap-2 max-[760px]:right-8 max-[760px]:top-8">
            <button
              className="coming-soon-hero__control grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/30 bg-black/35 text-2xl text-white backdrop-blur transition hover:border-violet-300 hover:bg-violet-500/80"
              type="button"
              aria-label={t("carouselPrevious")}
              onClick={() => changeSlide(-1)}
            >
              ‹
            </button>
            <button
              className="coming-soon-hero__control grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-white/30 bg-black/35 text-2xl text-white backdrop-blur transition hover:border-violet-300 hover:bg-violet-500/80"
              type="button"
              aria-label={t("carouselNext")}
              onClick={() => changeSlide(1)}
            >
              ›
            </button>
          </div>
          <div className="absolute bottom-10 right-12 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-white/85 backdrop-blur max-[760px]:right-8 max-[760px]:bottom-8">
            {activeIndex + 1} / {items.length}
          </div>
        </>
      )}
    </section>
  );
}

function ComingSoonSection() {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<{
    items: ComingSoonMedia[];
    error: string | null;
  } | null>(null);

  useEffect(() => {
    let active = true;
    getComingSoonMedia()
      .then((items) => {
        if (active) setState({ items, error: null });
      })
      .catch((cause: unknown) => {
        if (active) {
          setState({
            items: [],
            error: cause instanceof Error ? cause.message : t("unknownError"),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [t]);

  return (
    <div className="-mt-6">
      {!state && (
        <section className="coming-soon-loading" role="status" aria-busy="true">
          <SkeletonBlock className="coming-soon-loading__backdrop" />
          <div className="coming-soon-loading__content">
            <SkeletonBlock className="coming-soon-loading__badge" />
            <SkeletonBlock className="media-detail__skeleton-title" />
            <SkeletonBlock className="media-detail__skeleton-line" />
            <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short" />
            <SkeletonBlock className="coming-soon-loading__action" />
          </div>
        </section>
      )}
      {state?.error && (
        <p
          className="mx-auto my-4 w-[calc(100%-2rem)] max-w-screen-xl rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-rose-100"
          role="status"
        >
          {t("catalogUnavailable")}
        </p>
      )}
      {state && state.items.length > 0 && (
        <ComingSoonCarousel
          items={state.items}
          language={i18n.resolvedLanguage ?? "en"}
        />
      )}
    </div>
  );
}

export default ComingSoonSection;
