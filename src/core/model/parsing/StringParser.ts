import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/**
 * Analyseur de chaînes de caractères pour les notes et coefficients OGE.
 */
export class StringParser {
    private static readonly GRADE_SPLIT_CHAR: string = "/";
    private static readonly STANDARDIZED_SCORE_BASE: number = 20;

    /**
     * Nettoie et extrait le coefficient sous forme de nombre
     * @param coefficientText Texte à nettoyer (ex: "(10.50)", "(60.0)")
     * @returns Coefficient sous forme de number
     */
    public static ClearCoefficient(coefficientText: string): number {
        if (!coefficientText) return 0;

        // Nettoyage des parenthèses, espaces et conversion des virgules
        const cleaned = coefficientText
            .replace(/[()]/g, "")
            .replace(/,/g, ".")
            .trim();

        const match = cleaned.match(/[0-9]+(?:\.[0-9]+)?/);
        return match ? parseFloat(match[0]) : 0;
    }

    /**
     * Récupère les notes d'une section avec leur coefficient
     * @param sectionText Texte de la section à analyser (ex: "TP [ 17.00/20.0 (1.0) ] (1.0)")
     * @returns Tableau d'objets contenant les notes normalisées sur 20 et leur coefficient
     */
    public static GetNotesFromSectionInnerText(sectionText: string): GradeCoefficientPair[] {
        if (!sectionText) return [];

        // Recherche du bloc entre crochets [ ... ] de manière robuste
        const match = sectionText.match(/\[(.*?)\]/);
        if (!match) return [];

        const insideBrackets = match[1];
        return this.GetGradeCoefficientPairs(insideBrackets);
    }

    /**
     * Parse les couples Note/Coefficient à l'intérieur du bloc entre crochets
     */
    private static GetGradeCoefficientPairs(insideText: string): GradeCoefficientPair[] {
        const pairs: GradeCoefficientPair[] = [];
        if (!insideText) return pairs;

        // Expression régulière capturant chaque note (ex: "17.00/20.0" ou "14,5/20") et son coef optionnel "(1.0)"
        // Format typique: <note>/<base> suivi optionnellement de (<coef>)
        const regex = /([0-9]+(?:[.,][0-9]+)?)\s*\/\s*([0-9]+(?:[.,][0-9]+)?)(?:\s*\(([^)]+)\))?/g;

        let m: RegExpExecArray | null;
        while ((m = regex.exec(insideText)) !== null) {
            const gradeStr = m[1].replace(",", ".");
            const baseStr = m[2].replace(",", ".");
            const coefStr = m[3] ? m[3].replace(",", ".").trim() : "1";

            const rawGrade = parseFloat(gradeStr);
            const baseScore = parseFloat(baseStr);
            const coef = parseFloat(coefStr);

            if (!isNaN(rawGrade) && !isNaN(baseScore) && baseScore > 0) {
                const normalized = (rawGrade / baseScore) * this.STANDARDIZED_SCORE_BASE;
                pairs.push({
                    grade: normalized,
                    coefficient: isNaN(coef) || coef <= 0 ? 1 : coef
                });
            }
        }

        // Si la regex n'a rien trouvé (fallback sur l'algorithme historique si structure inhabituelle)
        if (pairs.length === 0 && insideText.includes(this.GRADE_SPLIT_CHAR)) {
            const fallbackText = insideText.replace(/\s/g, "");
            const notes = fallbackText.split(")");
            notes.pop();

            notes.forEach(n => {
                const split = n.split("(");
                if (split.length === 1) split.push("-1");
                const norm = this.NormalizeGrade(split[0]);
                if (!isNaN(norm)) {
                    pairs.push({
                        grade: norm,
                        coefficient: this.ClearCoefficient(split[1])
                    });
                }
            });
        }

        return pairs;
    }

    /**
     * Normalise une note en la rapportant sur 20
     * @param baseGrade Note à normaliser (ex: "10/20" ou "5/10" ou "14,5/20")
     * @returns Note normalisée sur 20
     */
    public static NormalizeGrade(baseGrade: string): number {
        if (!baseGrade) return NaN;
        const normalized = baseGrade.replace(",", ".").trim();
        const split: string[] = normalized.split(this.GRADE_SPLIT_CHAR);
        if (split.length < 2) return NaN;

        const val = parseFloat(split[0]);
        const base = parseFloat(split[1]);
        if (isNaN(val) || isNaN(base) || base === 0) return NaN;

        return (val / base) * this.STANDARDIZED_SCORE_BASE;
    }
}
