/**
 * Abstraction de stockage local et de session pour OGE Parser Max.
 * Permet d'isoler les accès à `localStorage` et `sessionStorage` et de faciliter
 * les tests unitaires sans dépendance globale au navigateur (principe D).
 */

/** Clés de persistance centralisées pour la version Max */
export const CLES_STOCKAGE = {
    vueDashboard: "oge_selected_view",
    ongletSemestre: "oge_selected_sem_key_v1",
    vueDetails: "oge_details_view",
    cacheSemestresPrefix: "oge_semesters_v4:",
    syncSession: "oge_session_bg_synced_v4",
    cacheShell: "oge_shell_cache_v1",
    notesVuesPrefix: "oge_seen_notes_v1:",
    historiqueMoyennesPrefix: "oge_avg_history_v1:"
} as const;

/** Contrat de stockage clé/valeur sécurisé pour les préférences et le cache */
export interface IPreferencesStockage {
    /** Lit une chaîne depuis le stockage persistant */
    lireTexte(cle: string): string | null;
    /** Écrit une chaîne dans le stockage persistant */
    ecrireTexte(cle: string, valeur: string): void;
    /** Lit et désérialise une valeur JSON depuis le stockage persistant */
    lireJson<T>(cle: string): T | null;
    /** Sérialise et enregistre une valeur JSON dans le stockage persistant */
    ecrireJson(cle: string, valeur: unknown): void;
    /** Lit une chaîne depuis le stockage de session */
    lireSession(cle: string): string | null;
    /** Écrit une chaîne dans le stockage de session */
    ecrireSession(cle: string, valeur: string): void;
}

/**
 * Implémentation standard appuyée sur `localStorage` et `sessionStorage`
 * avec protection contre les quotas dépassés et les contextes sans DOM.
 */
export class PreferencesStockageLocal implements IPreferencesStockage {
    /** @inheritdoc */
    public lireTexte(cle: string): string | null {
        if (typeof localStorage === "undefined") {
            return null;
        }
        try {
            return localStorage.getItem(cle);
        } catch {
            return null;
        }
    }

    /** @inheritdoc */
    public ecrireTexte(cle: string, valeur: string): void {
        if (typeof localStorage === "undefined") {
            return;
        }
        try {
            localStorage.setItem(cle, valeur);
        } catch {
            // Ignore les erreurs de quota ou de navigation privée
        }
    }

    /** @inheritdoc */
    public lireJson<T>(cle: string): T | null {
        const brut = this.lireTexte(cle);
        if (!brut) {
            return null;
        }
        try {
            return JSON.parse(brut) as T;
        } catch {
            return null;
        }
    }

    /** @inheritdoc */
    public ecrireJson(cle: string, valeur: unknown): void {
        try {
            this.ecrireTexte(cle, JSON.stringify(valeur));
        } catch {
            // Ignore les erreurs de sérialisation ou de quota
        }
    }

    /** @inheritdoc */
    public lireSession(cle: string): string | null {
        if (typeof sessionStorage === "undefined") {
            return null;
        }
        try {
            return sessionStorage.getItem(cle);
        } catch {
            return null;
        }
    }

    /** @inheritdoc */
    public ecrireSession(cle: string, valeur: string): void {
        if (typeof sessionStorage === "undefined") {
            return;
        }
        try {
            sessionStorage.setItem(cle, valeur);
        } catch {
            // Ignore les erreurs de stockage de session
        }
    }
}
