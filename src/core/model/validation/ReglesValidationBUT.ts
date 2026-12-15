/**
 * Définition des règles configurables de validation du BUT (principe Ouvert/Fermé).
 */
import {UE} from "../elements/UE";

/**
 * Politique de règles appliquée pour évaluer la validation d'un semestre ou d'une année de BUT.
 */
export interface IReglesValidationBUT {
    /** Seuil de validation d'une compétence / UE (10/20 dans le cadre national). */
    readonly seuilValidation: number;
    /** Seuil éliminatoire en dessous duquel aucune compensation n'est possible (8/20). */
    readonly seuilEliminatoire: number;
    /** Proportion minimale strictement requise de compétences validées pour le passage en BUT 1/2 (0.5 = plus de la moitié). */
    readonly ratioMinimumValidation: number;
    /** Années de BUT pour lesquelles la compensation entre 8 et 10 est autorisée (par défaut BUT 1 et BUT 2). */
    readonly anneesAvecCompensation?: ReadonlySet<number>;
    /** Compétences terminales devant obligatoirement atteindre le seuil de validation selon l'année de BUT. */
    readonly competencesTerminalesParAnnee: ReadonlyMap<number, ReadonlySet<number>>;
    /** Résolveur optionnel des crédits ECTS d'une UE lorsque ceux-ci ne sont pas présents dans le DOM OGE. */
    readonly resoudreEctsUE?: (ue: UE, ues: readonly UE[]) => number | null;
}

/** Explication officielle concernant les compétences terminales bloquantes en fin de BUT 2. */
export const INFO_COMPETENCE_TERMINALE_BUT2 =
    "Compétence terminale en BUT 2 (C1 Réaliser, C2 Optimiser, C6 Collaborer) : non poursuivie en 3e année, sa moyenne annuelle RCUE (S3 + S4) doit être ≥ 10/20 pour autoriser le passage.";

/** Explication officielle concernant l'impossibilité de conserver une compétence entre 8 et 10 de BUT 1 à BUT 2. */
export const INFO_DETTE_BUT1_NON_VALIDEE =
    "Compétence déjà comprise entre 8 et 10 en BUT 1 : la compensation deux années de suite sur la même compétence est impossible, une moyenne ≥ 10/20 est requise en BUT 2.";

/** Explication officielle concernant l'absence de compensation en BUT 3. */
export const INFO_VALIDATION_STRICTE_BUT3 =
    "En BUT 3, aucune tolérance entre 8 et 10 n'est applicable : toutes les compétences doivent atteindre au moins 10/20 pour valider le diplôme.";

/** Jeu de règles officielles par défaut pour le BUT Informatique. */
export const REGLES_BUT_PAR_DEFAUT: IReglesValidationBUT = {
    seuilValidation: 10,
    seuilEliminatoire: 8,
    ratioMinimumValidation: 0.5,
    anneesAvecCompensation: new Set<number>([1, 2]),
    competencesTerminalesParAnnee: new Map<number, ReadonlySet<number>>([
        [2, new Set<number>([1, 2, 6])]
    ])
};
