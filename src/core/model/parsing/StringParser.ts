/**
 * Structure, constantes (`GRADE_SPLIT_CHAR`, `STANDARDIZED_SCORE_BASE`), signatures
 * (`ClearCoefficient`, `GetNotesFromSectionInnerText`, `GetGradeCoefficientPairs`, `NormalizeGrade`)
 * et bloc de fallback historique reconstruits par rétro-ingénierie depuis
 * `src/Model/LogicLayer/Parsing/StringParser.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Parsing multiligne par expression régulière ajouté ultérieurement par Joachim (`FreezWRLD`).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/**
 * Analyseur de chaînes de caractères pour les notes et coefficients OGE.
 */
export class StringParser {
    private static readonly GRADE_SPLIT_CHAR: string = "/";
    private static readonly STANDARDIZED_SCORE_BASE: number = 20;

    /**
     * Nettoie et extrait le coefficient sous forme de nombre.
     * @param coefficientText Texte à nettoyer (ex: "(10.50)", "(60.0)", "Pôle Ressource (60.0)")
     * @returns Coefficient sous forme de nombre (`0` si absent ou invalide)
     */
    public static ClearCoefficient(coefficientText: string): number {
        if (!coefficientText) return 0;

        // Cherche en priorité un nombre entre parenthèses, ex: "(15.0)", "(60.0)"
        const parenMatch = coefficientText.match(/\(([^)]+)\)/);
        const target = parenMatch ? parenMatch[1] : coefficientText;

        const cleaned = target.replace(/,/g, ".").trim();
        const numMatch = cleaned.match(/[0-9]+(?:\.[0-9]+)?/);
        return numMatch ? parseFloat(numMatch[0]) : 0;
    }

    /**
     * Récupère les notes d'une section avec leur coefficient.
     * @param sectionText Texte de la section à analyser (ex: "TP [ 17.00/20.0 (1.0) 18.50/20.0 (1.0) ] (1.0)")
     * @returns Tableau d'objets contenant les notes normalisées sur 20 et leur coefficient
     */
    public static GetNotesFromSectionInnerText(sectionText: string): GradeCoefficientPair[] {
        if (!sectionText) return [];

        // Recherche des crochets même à travers plusieurs lignes de DOM
        const start = sectionText.indexOf("[");
        const end = sectionText.lastIndexOf("]");
        if (start === -1 || end === -1 || end <= start) return [];

        const insideBrackets = sectionText.slice(start + 1, end).trim();
        return this.GetGradeCoefficientPairs(insideBrackets);
    }

    /**
     * Parse les couples Note/Coefficient à l'intérieur du bloc entre crochets.
     */
    private static GetGradeCoefficientPairs(insideText: string): GradeCoefficientPair[] {
        const pairs: GradeCoefficientPair[] = [];
        if (!insideText) return pairs;

        // Expression régulière robuste supportant multilignes, virgules/points, et coefficients optionnels
        const regex = /([0-9]+(?:[.,][0-9]+)?)\s*\/\s*([0-9]+(?:[.,][0-9]+)?)(?:\s*\(([^)]+)\))?/g;

        let match: RegExpExecArray | null;
        while ((match = regex.exec(insideText)) !== null) {
            const rawScore = parseFloat(match[1].replace(",", "."));
            const baseScore = parseFloat(match[2].replace(",", "."));
            const coef = match[3] ? parseFloat(match[3].replace(/[()]/g, "").replace(",", ".").trim()) : 1;

            if (Number.isFinite(rawScore) && Number.isFinite(baseScore) && baseScore > 0) {
                pairs.push({
                    grade: (rawScore / baseScore) * this.STANDARDIZED_SCORE_BASE,
                    coefficient: (Number.isFinite(coef) && coef > 0) ? coef : 1
                });
            }
        }

        // Fallback historique repris directement d'OGE Parser v5.7 d'Helix (`helix7090`)
        // si la regex ne trouve rien (ex: structure inhabituelle)
        if (pairs.length === 0 && insideText.includes(this.GRADE_SPLIT_CHAR)) {
            const cleanText = insideText.replace(/\s/g, "");
            const notes = cleanText.split(")");
            notes.pop();

            notes.forEach(n => {
                const split = n.split("(");
                if (split.length === 1) split.push("-1");
                const norm = this.NormalizeGrade(split[0]);
                if (norm !== null) {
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
     * Normalise une note en la rapportant sur 20.
     * @param baseGrade Note à normaliser (ex: "10/20" ou "5/10" ou "14,5/20")
     * @returns Note normalisée sur 20, ou `null` si le format est invalide
     */
    public static NormalizeGrade(baseGrade: string): number | null {
        if (!baseGrade) return null;
        const normalized = baseGrade.replace(",", ".").trim();
        const split: string[] = normalized.split(this.GRADE_SPLIT_CHAR);
        if (split.length < 2) return null;

        const val = parseFloat(split[0]);
        const base = parseFloat(split[1]);
        if (!Number.isFinite(val) || !Number.isFinite(base) || base <= 0) return null;

        return (val / base) * this.STANDARDIZED_SCORE_BASE;
    }
}
