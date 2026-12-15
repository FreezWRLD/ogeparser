/**
 * Contrat d'abstraction pour la localisation des lignes cibles d'affichage dans le DOM OGE.
 * Dérivé des accesseurs DOM de `ViewParser` dans OGE Parser v5.7 d'Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */

/**
 * Interface d'accès aux éléments DOM nécessaires à l'injection des résultats dans OGE.
 */
export interface IViewParser {
    /** Nombre total d'UE détectées dans la page. */
    readonly UECount: number;

    /** Indique si les moyennes officielles du jury sont déjà affichées. */
    readonly AreGradesShown: boolean;

    /** Retourne la ligne d'en-tête d'une UE. */
    GetUEElement(ue: number): HTMLElement | null;

    /** Retourne la ligne du pôle Ressources d'une UE. */
    GetPoleCCElement(ue: number): HTMLElement | null;

    /** Retourne la ligne du pôle SAÉ d'une UE. */
    GetPoleSaeElement(ue: number): HTMLElement | null;

    /** Retourne les lignes des ressources (hors SAÉ) d'une UE. */
    GetCCGradeElements(ue: number): HTMLElement[];

    /** Retourne les lignes des SAÉ d'une UE. */
    GetSAEGradeElements(ue: number): HTMLElement[];
}
