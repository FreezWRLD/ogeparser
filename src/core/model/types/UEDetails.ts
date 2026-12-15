/**
 * Interface de base (`Name`, `UEResult`, `CCResult`, `SAEResult`, `AllCCResults`, `AllSAEResults`)
 * reconstruite par rétro-ingénierie depuis `src/Model/Types/Grades/UEDetails.ts` de l'extension
 * originale OGE Parser v5.7 créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Propriétés optionnelles `Coefficient`, `PoleCCCoeff`, `PoleSAECoeff` et `Ects` ajoutées ultérieurement par Joachim (`FreezWRLD`).
 */

/** Résultats détaillés d'une UE */
export interface UEDetails {
    Name: string;
    UEResult: number | null;
    CCResult: number | null;
    SAEResult: number | null;
    AllCCResults: (number | null)[];
    AllSAEResults: (number | null)[];
    Coefficient?: number;
    PoleCCCoeff?: number;
    PoleSAECoeff?: number;
    Ects?: number | null;
}
