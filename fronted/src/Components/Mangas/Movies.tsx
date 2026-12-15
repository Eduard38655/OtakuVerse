import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { getPopularMovies, type Movie } from "../../api/movie.api";

function Movies() {
  const { t } = useTranslation();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadMovies() {
      try {
        const results = await getPopularMovies();
        if (active) setMovies(results);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Error desconocido",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadMovies();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <h1>{t("movies")}</h1>
      {loading && <p>{t("loadingMovies")}</p>}
      {error && <p role="alert">{t("moviesLoadError", { detail: error })}</p>}
      {!loading && !error && movies.length === 0 && <p>{t("noMovies")}</p>}
      <section>
        {movies.map((movie) => (
          <article key={movie.id}>
            <Link to={`/peliculas/${movie.id}`}>
              {movie.poster && (
                <img src={movie.poster} alt={movie.title} loading="lazy" />
              )}
              <h2>{movie.title}</h2>
              {movie.status && <p>{movie.status}</p>}
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}

export default Movies;
