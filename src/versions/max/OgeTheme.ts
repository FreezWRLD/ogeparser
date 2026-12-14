export type ThemePreference = "auto" | "dark" | "light";
export type ResolvedTheme = "dark" | "light";

const PREF_KEY = "oge_theme_preference";
const LEGACY_THEME_KEY = "oge_selected_theme";

type ThemeListener = (resolved: ResolvedTheme, pref: ThemePreference) => void;

/**
 * Gestionnaire unifié du thème (Auto / Sombre / Clair) partagé sur toutes les pages OGE.
 */
export class OgeTheme {
    private static listeners = new Set<ThemeListener>();
    private static mediaBound = false;

    public static getPreference(): ThemePreference {
        try {
            const raw = localStorage.getItem(PREF_KEY);
            if (raw === "auto" || raw === "dark" || raw === "light") return raw;
            const legacy = localStorage.getItem(LEGACY_THEME_KEY);
            if (legacy === "dark" || legacy === "light") return legacy;
        } catch {
            // ignore storage errors
        }
        return "dark";
    }

    public static resolve(pref: ThemePreference = this.getPreference()): ResolvedTheme {
        if (pref === "dark" || pref === "light") return pref;
        if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
            return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
        }
        return "dark";
    }

    public static setPreference(pref: ThemePreference): ResolvedTheme {
        try {
            localStorage.setItem(PREF_KEY, pref);
        } catch {
            // ignore
        }
        const resolved = this.apply(pref);
        this.listeners.forEach(fn => fn(resolved, pref));
        return resolved;
    }

    public static apply(pref: ThemePreference = this.getPreference()): ResolvedTheme {
        const resolved = this.resolve(pref);
        try {
            localStorage.setItem(LEGACY_THEME_KEY, resolved);
        } catch {
            // ignore
        }

        if (document.body) {
            document.body.classList.toggle("oge-theme-dark", resolved === "dark");
            document.body.classList.toggle("oge-theme-light", resolved === "light");
        }
        document.documentElement.setAttribute("data-oge-theme", resolved);
        this.bindMediaListener();
        return resolved;
    }

    public static onChange(listener: ThemeListener): () => void {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private static bindMediaListener(): void {
        if (this.mediaBound || typeof window === "undefined" || typeof window.matchMedia !== "function") return;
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
