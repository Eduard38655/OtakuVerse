import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import { getMovieDetails, type MovieDetail } from "../../api/movie.api";

function MovieDetails() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [movie, setMovie] = useState<MovieDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const language = i18n.resolvedLanguage ?? "en";

  useEffect(() => {
    let active = true;

    async function loadMovie() {
      if (!id) {
        setError(t("movieNotFound"));
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const result = await getMovieDetails(id);
        if (active) setMovie(result);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : t("unknownError"),
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMovie();
    return () => {
      active = false;
    };
  }, [id, t]);

  if (loading) return <p>{t("loadingMovieDetails")}</p>;
  if (error) {
    return <main><p role="alert">{t("movieDetailsLoadError", { detail: error })}</p></main>;
  }
  if (!movie) return <p>{t("movieNotFound")}</p>;

  return (
    <main>
      <Link to="/peliculas">{t("backToMovies")}</Link>
      <h1>{movie.title}</h1>
      {movie.poster && <img src={movie.poster} alt={movie.title} />}
      {movie.description && (
        <section>
          <h2>{t("synopsis")}</h2>
          <p style={{ whiteSpace: "pre-line" }}>{movie.description}</p>
        </section>
      )}
      <dl>
        {movie.status && (
          <div>
            <dt>{t("status")}</dt>
            <dd>{movie.status}</dd>
          </div>
        )}
        {movie.duration != null && (
          <div>
            <dt>{t("duration")}</dt>
            <dd>{t("durationMinutes", { count: movie.duration })}</dd>
          </div>
        )}
        {movie.averageScore != null && (
          <div>
            <dt>{t("score")}</dt>
            <dd>{new Intl.NumberFormat(language).format(movie.averageScore)}%</dd>
          </div>
        )}
      </dl>
      {movie.genres && movie.genres.length > 0 && (
        <p>{movie.genres.join(" · ")}</p>
      )}
    </main>
  );
}

export default MovieDetails;
