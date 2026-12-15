/**
 * Interface (`DisplayWarning`, `DisplayGrades`) reconstruite par rétro-ingénierie depuis
 * `src/View/GradeDisplay.ts` de l'extension originale OGE Parser v5.7 créée par Helix
 * (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Méthode optionnelle `UpdateGrades?` ajoutée ultérieurement par Joachim (`FreezWRLD`).
 */
import {Semestre} from "../model/elements/Semestre";

/** Interface d'affichage des résultats sur OGE */
export interface GradeDisplay {
    DisplayWarning(): void;
    DisplayGrades(semester: Semestre): void;
    UpdateGrades?(semester: Semestre): void;
}
