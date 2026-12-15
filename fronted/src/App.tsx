import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import LateralBar from "./Components/Commun/LateralBar";
import SearchBar from "./Components/Commun/SearchBar";
import AnimesDetails from "./Components/Mangas/AnimeDetails";
import MovieDetails from "./Components/Mangas/MovieDetails";
import ProfileDetails from "./Components/Mangas/Details";
import HomePage from "./Components/Mangas/MainContent";
import Movies from "./Components/Mangas/Movies";
import ReadChapter from "./Components/Mangas/ReadChapter";
import Series from "./Components/Mangas/Series";
function AppLayout() {
  return (
    <div className="app-layout flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 w-64 max-[760px]:static max-[760px]:w-full">
        <LateralBar />
      </aside>
      <div className="app-content ml-64 min-w-0 flex-1 max-[760px]:ml-0">
        <header className="sticky top-0 z-20">
          <SearchBar />
        </header>
        <Outlet />
      </div>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/peliculas" element={<Movies />} />
          <Route path="/peliculas/:id" element={<MovieDetails />} />
          <Route path=":tipo" element={<HomePage />} />
          <Route
            path=":nombre/details/:id"
            element={<ProfileDetails />}
          />
          <Route
            path=":nombre/read/:id/:chapter"
            element={<ReadChapter />}
          />
          <Route path="/animes" element={<Series />} />
          <Route path="/animes/:title/series/:id" element={<AnimesDetails />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
