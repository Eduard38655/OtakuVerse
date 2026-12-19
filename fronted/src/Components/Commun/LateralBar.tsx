import { useTranslation } from "react-i18next";
import { Link, NavLink, useSearchParams } from "react-router-dom";

const sections = [
  { to: "/animes", label: "anime", icon: "anime" },
  { to: "/manga", label: "manga", icon: "manga" },
  { to: "/manhwa", label: "manhwa", icon: "manhwa" },
  { to: "/manhua", label: "manhua", icon: "manhua" },
  { to: "/comics", label: "comics", icon: "comics" },
  { to: "/webtoons", label: "webtoons", icon: "webtoons" },
  { to: "/novelas", label: "lightNovels", icon: "novels" },
  { to: "/adulto", label: "adultCategory", icon: "adult" },
] as const;

const iconPaths: Record<(typeof sections)[number]["icon"], string[]> = {
  anime: ["M5 4h14v16H5z", "m10 8 5 4-5 4z"],
  manga: [
    "M4 4h6a4 4 0 0 1 4 4v13a4 4 0 0 0-4-4H4z",
    "M20 4h-2a4 4 0 0 0-4 4v13a4 4 0 0 1 4-4h2z",
  ],
  manhwa: ["M5 4h14v16H5z", "M8 8h8", "M8 12h8", "M8 16h5"],
  manhua: ["M4 5h12v15H4z", "M8 2h12v15", "M7 9h6", "M7 13h6"],
  comics: [
    "M4 4h16v12H9l-5 4z",
    "M8 9h8",
    "M8 12h5",
  ],
  webtoons: ["M7 3h10v18H7z", "M10 6h4", "M10 17h4"],
  novels: ["M5 3h14v18H5z", "M8 7h8", "M8 11h8", "M8 15h6"],
  adult: ["M4 4h16v16H4z", "M8 9h8", "M12 9v7", "M9 16h6"],
};

function LateralBar({ open }: { open: boolean }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const selectedCategory = searchParams.get("type");

  return (
    <div
      className={`flex h-full flex-col overflow-y-auto border-r border-white/10 bg-[var(--app-surface)] text-[var(--app-text)] max-[760px]:h-auto max-[760px]:border-r-0 max-[760px]:border-b max-[760px]:p-3 ${open ? "p-4" : "px-2 py-4"}`}
    >
      <Link
        className="app-brand mb-6 text-xl font-black tracking-tight text-[var(--app-primary)] max-[760px]:mb-3"
        to="/animes"
      >
        <img
          className="app-brand__mark"
          src={`${import.meta.env.BASE_URL}otakuverse-mark.png`}
          alt=""
          aria-hidden="true"
        />
        <span className={open ? "" : "sr-only"}>OtakuVerse</span>
      </Link>

      <nav className="max-[760px]:overflow-x-auto">
        <ul
          className={`flex gap-1 ${open ? "flex-col" : "flex-col items-center"} max-[760px]:w-max max-[760px]:flex-row`}
        >
          {sections.map((section) => (
            <li key={section.to}>
              <NavLink
                to={section.to}
                end={section.to === "/adulto"}
                title={!open ? t(section.label) : undefined}
                aria-label={t(section.label)}
                className={({ isActive }) => {
                  const categoryActive =
                    selectedCategory !== null &&
                    (section.to === "/adulto"
                      ? selectedCategory === "adult"
                      : section.to.slice(1) === selectedCategory);
                  const active = isActive || categoryActive;
                  return `nav-link flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[var(--app-primary)] ${open ? "justify-start" : "w-10 justify-center px-0"} ${active ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`;
                }}
              >
                <span
                  className={`nav-link__icon nav-link__icon--${section.icon}`}
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {iconPaths[section.icon].map((path) => (
                      <path key={path} d={path} />
                    ))}
                  </svg>
                </span>
                <span className={open ? "" : "sr-only"}>{t(section.label)}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default LateralBar;
