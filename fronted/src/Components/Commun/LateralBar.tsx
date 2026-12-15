import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

const themes = [
    { id: "dark-anime", label: "themeDarkAnime" },
    { id: "sakura-night", label: "themeSakuraNight" },
    { id: "ocean-blue", label: "themeOceanBlue" },
    { id: "paper-manga", label: "themePaperManga" },
] as const;
type ThemeId = (typeof themes)[number]["id"];

function isThemeId(value: string | null): value is ThemeId {
    return themes.some((theme) => theme.id === value);
}

function getSavedTheme(): ThemeId {
    const savedTheme = window.localStorage.getItem("otakuverse-theme");
    return isThemeId(savedTheme) ? savedTheme : "dark-anime";
}

function LateralBar() {
    const { t, i18n } = useTranslation();
    const [theme, setTheme] = useState<ThemeId>(getSavedTheme);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem("otakuverse-theme", theme);
    }, [theme]);

    return (
        <div className="flex h-full flex-col overflow-y-auto border-r border-white/10 bg-[var(--app-surface)] p-5 text-[var(--app-text)] max-[760px]:h-auto max-[760px]:border-r-0 max-[760px]:border-b max-[760px]:p-3">
            <div className="app-brand mb-8 text-2xl font-black tracking-tight text-[var(--app-primary)] max-[760px]:mb-3">OtakuVerse</div>

            <nav className="max-[760px]:overflow-x-auto">
                <ul className="flex flex-col gap-1 max-[760px]:w-max max-[760px]:flex-row">

                    <li><NavLink
                        to="/animes"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Animes
                    </NavLink></li>
                    <li><NavLink
                        to="/manga"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Manga
                    </NavLink></li>
                    <li><NavLink
                        to="/manhwa"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Manhwa
                    </NavLink></li>
                    <li><NavLink
                        to="/manhua"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Manhua
                    </NavLink></li>
                    <li><NavLink
                        to="/comics"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Cómics
                    </NavLink></li>
                    <li><NavLink
                        to="/webtoons"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Webtoons
                    </NavLink></li>
                    <li><NavLink
                        to="/novelas"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Novelas ligeras
                    </NavLink></li>
                    <li><NavLink
                        to="/peliculas"
                        className={({ isActive }) =>
                            `nav-link block rounded-lg px-3 py-2 transition hover:bg-white/10 ${isActive ? "active bg-white/10 font-semibold text-[var(--app-primary)]" : "text-[var(--app-text)]"}`
                        }
                    >
                        Peliculas
                    </NavLink></li>
                </ul>
            </nav>

            <section className="app-settings mt-auto pt-6 max-[760px]:hidden">
                <details>
                    <summary>{t("appearanceSettings")}</summary>
                    <label>
                        {t("theme")}
                        <select
                            value={theme}
                            onChange={(event) =>
                                setTheme(
                                    isThemeId(event.target.value)
                                        ? event.target.value
                                        : "dark-anime",
                                )
                            }
                        >
                            {themes.map((option) => (
                                <option key={option.id} value={option.id}>
                                    {t(option.label)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label>
                        {t("appLanguage")}
                        <select
                            value={i18n.resolvedLanguage?.startsWith("es") ? "es" : "en"}
                            onChange={(event) => void i18n.changeLanguage(event.target.value)}
                        >
                            <option value="es">{t("spanish")}</option>
                            <option value="en">{t("english")}</option>
                        </select>
                    </label>
                </details>
            </section>

        </div>
    );
}

export default LateralBar