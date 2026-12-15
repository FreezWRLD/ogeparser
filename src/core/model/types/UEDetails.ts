/**
 * Interface de base (`Name`, `UEResult`, `CCResult`, `SAEResult`, `AllCCResults`, `AllSAEResults`)
 * reconstruite par rétro-ingénierie depuis `src/Model/Types/Grades/UEDetails.ts` de l'extension
 * originale OGE Parser v5.7 créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Propriétés optionnelles `Coefficient`, `PoleCCCoeff` et `PoleSAECoeff` ajoutées ultérieurement par Joachim (`FreezWRLD`).
 */

/** Résultats détaillés d'une UE */
export interface UEDetails {
    Name: string;
    UEResult: number;
    CCResult: number;
    SAEResult: number;
    AllCCResults: number[];
    AllSAEResults: number[];
    Coefficient?: number;
    PoleCCCoeff?: number;
    PoleSAECoeff?: number;
}
