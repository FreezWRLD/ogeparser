/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Elements/GradeCoefficientPair.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */

/** Représente une paire Note / Coefficient */
export interface GradeCoefficientPair {
    grade: number;
    coefficient: number;
}
