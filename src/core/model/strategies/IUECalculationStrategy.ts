/**
 * Interface ajoutée par Joachim (`FreezWRLD`), dépendant de la hiérarchie de calcul
 * (`Section` / `Ressource` / `UE` / `Semestre`) issue de la rétro-ingénierie d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 *
 * Restreinte au strict calcul de la moyenne d'une UE afin de respecter le principe
 * de ségrégation des interfaces (ISP) et le principe de substitution de Liskov (LSP).
 */
import {ElementPondere} from "../math/MoyennePonderee";

/** Paramètres fournis à une stratégie pour calculer la moyenne d'une UE. */
export interface ParametresCalculUE {
    /** Ensemble des ressources et SAÉ de l'UE avec leurs coefficients. */
    readonly ressources: readonly ElementPondere[];
    /** Moyenne du pôle Ressources (contrôle continu), ou `null` si aucune note. */
    readonly moyenneCC: number | null;
    /** Moyenne du pôle SAÉ, ou `null` si aucune note. */
    readonly moyenneSAE: number | null;
    /** Coefficient officiel du pôle Ressources (par défaut 60). */
    readonly coeffPoleCC?: number;
    /** Coefficient officiel du pôle SAÉ (par défaut 40). */
    readonly coeffPoleSAE?: number;
}

/**
 * Contrat d'une stratégie de calcul de moyenne d'Unité d'Enseignement (UE).
 */
export interface IUECalculationStrategy {
    /** Identifiant technique de la stratégie. */
    readonly id: string;
    /** Nom lisible de la stratégie. */
    readonly nom: string;
    /** Description synthétique de la formule appliquée. */
    readonly description: string;

    /**
     * Calcule la moyenne d'une UE à partir de ses composantes.
     *
     * @param parametres Composantes et coefficients des pôles/ressources de l'UE.
     * @returns La moyenne calculée de l'UE, ou `null` si aucune note n'est exploitable.
     */
    calculerMoyenneUE(parametres: ParametresCalculUE): number | null;
}
