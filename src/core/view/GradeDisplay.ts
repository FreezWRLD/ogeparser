/**
 * Interface (`DisplayWarning`, `DisplayGrades`) reconstruite par rétro-ingénierie depuis
 * `src/View/GradeDisplay.ts` de l'extension originale OGE Parser v5.7 créée par Helix
 * (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Semestre} from "../model/elements/Semestre";

/** Interface d'affichage des résultats sur OGE */
export interface GradeDisplay {
    /** Met à jour le bandeau d'avertissement indiquant la date de publication officielle. */
    DisplayWarning(): void;

    /** Affiche les moyennes calculées pour le semestre donné. */
    DisplayGrades(semester: Semestre): void;
}
