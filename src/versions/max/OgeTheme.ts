/** Préférence utilisateur de thème */
export type ThemePreference = "auto" | "dark" | "light";

/** Thème effectif résolu */
export type ResolvedTheme = "dark" | "light";

const PREF_KEY = "oge_theme_preference";
const LEGACY_THEME_KEY = "oge_selected_theme";

type ThemeListener = (resolved: ResolvedTheme, pref: ThemePreference) => void;

/**
 * Gestionnaire unifié du thème (Auto / Sombre / Clair) partagé sur toutes les pages OGE.
 */
export class OgeTheme {
    private static readonly listeners = new Set<ThemeListener>();
    private static mediaBound = false;

    /** Retourne la préférence de thème enregistrée dans le navigateur */
    public static getPreference(): ThemePreference {
        let preference: ThemePreference = "dark";
        try {
            const raw = localStorage.getItem(PREF_KEY);
            if (raw === "auto" || raw === "dark" || raw === "light") {
                preference = raw;
            } else {
                const legacy = localStorage.getItem(LEGACY_THEME_KEY);
                if (legacy === "dark" || legacy === "light") {
                    preference = legacy;
                }
            }
        } catch {
            // Ignore les erreurs d'accès au stockage local (navigation privée ou quota)
        }
        return preference;
    }

    /** Résout la préférence courante en thème clair ou sombre effectif */
    public static resolve(pref: ThemePreference = this.getPreference()): ResolvedTheme {
        let resolved: ResolvedTheme = "dark";
        if (pref === "dark" || pref === "light") {
            resolved = pref;
        } else if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
            resolved = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
        }
        return resolved;
    }

    /** Enregistre une nouvelle préférence de thème et notifie les observateurs */
    public static setPreference(pref: ThemePreference): ResolvedTheme {
        try {
            localStorage.setItem(PREF_KEY, pref);
        } catch {
            // Ignore les erreurs d'écriture dans le stockage local
        }
        const resolved = this.apply(pref);
        this.listeners.forEach(fn => fn(resolved, pref));
        return resolved;
    }

    /** Applique le thème résolu sur les attributs et classes du document */
    public static apply(pref: ThemePreference = this.getPreference()): ResolvedTheme {
        const resolved = this.resolve(pref);
        try {
            localStorage.setItem(LEGACY_THEME_KEY, resolved);
        } catch {
            // Ignore les erreurs d'écriture dans le stockage local
        }

        if (typeof document !== "undefined") {
            if (document.body) {
                document.body.classList.toggle("oge-theme-dark", resolved === "dark");
                document.body.classList.toggle("oge-theme-light", resolved === "light");
            }
            if (document.documentElement) {
                document.documentElement.setAttribute("data-oge-theme", resolved);
            }
        }
        this.bindMediaListener();
        return resolved;
    }

    /** Abonne un observateur aux changements de thème */
    public static onChange(listener: ThemeListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private static bindMediaListener(): void {
        if (!this.mediaBound && typeof window !== "undefined" && typeof window.matchMedia === "function") {
            this.mediaBound = true;
            const mq = window.matchMedia("(prefers-color-scheme: light)");
            const handler = () => {
                if (this.getPreference() === "auto") {
                    const resolved = this.apply("auto");
                    this.listeners.forEach(fn => fn(resolved, "auto"));
                }
            };
            if (typeof mq.addEventListener === "function") {
                mq.addEventListener("change", handler);
            } else if (typeof mq.addListener === "function") {
                mq.addListener(handler);
            }
        }
    }
}
