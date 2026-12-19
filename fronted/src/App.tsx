import { lazy, Suspense, useState } from "react";
import {
  BrowserRouter,
  Link,
  Navigate,
  Outlet,
  Route,
  Routes,
} from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import LateralBar from "./Components/Commun/LateralBar";
import { AdultAccessProvider, AdultRouteGuard } from "./Components/Commun/AdultAccess";
import { SkeletonBlock } from "./Components/Commun/LoadingSkeleton";
import SearchBar from "./Components/Commun/SearchBar";
import Seo from "./Components/Commun/Seo";

const AdultCatalog = lazy(() => import("./Components/Mangas/AdultCatalog"));
const AnimesDetails = lazy(() => import("./Components/Mangas/AnimeDetails"));
const MangaFormatCatalog = lazy(() => import("./Components/Mangas/MangaFormatCatalog"));
const MangaFormatDetails = lazy(() => import("./Components/Mangas/MangaFormatDetails"));
const ProfileDetails = lazy(() => import("./Components/Mangas/Details"));
const HomePage = lazy(() => import("./Components/Mangas/MainContent"));
const ReadChapter = lazy(() => import("./Components/Mangas/ReadChapter"));
const Series = lazy(() => import("./Components/Mangas/Series"));
const EpisodePlayer = lazy(() => import("./Components/Mangas/EpisodePlayer"));

function NoIndexPage({
  titleKey,
  children,
}: {
  titleKey: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <>
      <Seo title={t(titleKey)} description="" noIndex />
      {children}
    </>
  );
}

function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <main className="page-shell">
      <Seo title={t("notFoundTitle")} description="" noIndex />
      <h1>{t("notFoundTitle")}</h1>
      <p>{t("notFoundDescription")}</p>
      <Link to="/animes">{t("anime")}</Link>
    </main>
  );
}

function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <AdultAccessProvider>
      <div className="app-layout flex min-h-screen max-[760px]:flex-col" data-sidebar-open={sidebarOpen}>
        <aside className={`fixed inset-y-0 left-0 z-30 overflow-hidden transition-[width,height] duration-300 max-[760px]:static max-[760px]:inset-auto ${sidebarOpen ? "w-56 max-[760px]:h-auto max-[760px]:w-full" : "w-16 max-[760px]:h-auto max-[760px]:w-full"}`}>
          <LateralBar open={sidebarOpen} />
        </aside>
        <div className={`app-content min-w-0 flex-1 transition-[margin] duration-300 max-[760px]:ml-0 ${sidebarOpen ? "ml-56" : "ml-16"}`}>
          <header className="sticky top-0 z-20">
            <SearchBar
              sidebarOpen={sidebarOpen}
              onToggleSidebar={() => setSidebarOpen((open) => !open)}
            />
          </header>
          <Outlet />
        </div>
      </div>
    </AdultAccessProvider>
  );
}

function App() {
  return (
    <BrowserRouter
      basename={import.meta.env.BASE_URL.replace(/\/$/, "")}
      future={{
        v7_startTransition: true,
        v7_relativeSplatPath: true,
      }}
    >
      <Suspense
        fallback={
          <main className="page-shell">
            <SkeletonBlock className="episode-video-skeleton" />
          </main>
        }
      >
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/animes" replace />} />
            <Route path="/anime" element={<Navigate to="/animes" replace />} />
            <Route
              path="/adulto"
              element={
                <NoIndexPage titleKey="seoAdultTitle">
                  <AdultCatalog />
                </NoIndexPage>
              }
            />
            <Route
              path="/webtoons"
              element={<MangaFormatCatalog category="webtoons" />}
            />
            <Route
              path="/novelas"
              element={<MangaFormatCatalog category="lightNovels" />}
            />
            <Route
              path="/novelas/:id"
              element={<MangaFormatDetails category="lightNovels" />}
            />
            <Route
              path="/webtoons/:id"
              element={<MangaFormatDetails category="webtoons" />}
            />
            <Route
              path="/animes/:title/series/:id/episode/:provider/:audio/:episode"
              element={
                <NoIndexPage titleKey="seoEpisodeTitle">
                  <EpisodePlayer />
                </NoIndexPage>
              }
            />
            <Route path="/manga" element={<HomePage type="manga" />} />
            <Route path="/manhwa" element={<HomePage type="manhwa" />} />
            <Route path="/manhua" element={<HomePage type="manhua" />} />
            <Route path="/comics" element={<HomePage type="comics" />} />
            <Route
              path=":nombre/details/:id"
              element={
                <AdultRouteGuard>
                  <ProfileDetails />
                </AdultRouteGuard>
              }
            />
            <Route
              path=":nombre/read/:id/:chapter"
              element={
                <AdultRouteGuard>
                  <NoIndexPage titleKey="seoReaderTitle">
                    <ReadChapter />
                  </NoIndexPage>
                </AdultRouteGuard>
              }
            />
            <Route
              path="/animes-de-accion"
              element={<Series key="action" landing="action" />}
            />
            <Route
              path="/animes-de-romance"
              element={<Series key="romance" landing="romance" />}
            />
            <Route
              path="/animes-de-temporada"
              element={<Series key="season" landing="season" />}
            />
            <Route path="/animes" element={<Series />} />
            <Route path="/animes/:title/series/:id" element={<AnimesDetails />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
