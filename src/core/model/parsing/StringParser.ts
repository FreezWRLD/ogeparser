/**
 * Structure, constantes (`GRADE_SPLIT_CHAR`, `STANDARDIZED_SCORE_BASE`), signatures
 * (`ClearCoefficient`, `GetNotesFromSectionInnerText`, `GetGradeCoefficientPairs`, `NormalizeGrade`)
 * et bloc de fallback historique reconstruits par rétro-ingénierie depuis
 * `src/Model/LogicLayer/Parsing/StringParser.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 *
 * Extensions par Joachim (`FreezWRLD`) : parsing multiligne par expression régulière,
 * filtrage des dates et notes programmées (`NettoyerDatesEtHoraires`, `ExtraireNoteCelluleDetail`).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/** Résultat normalisé de l'analyse d'une cellule de note dans la vue détaillée. */
export interface NoteCelluleDetail {
    readonly noteBrute: number | null;
    readonly bareme: number;
    readonly estProgrammee: boolean;
    readonly datePublication: string | null;
}

const MOTIF_DATE_COMPLETE = /(?<!\d)(?:\d{1,2}\s*\/\s*\d{1,2}\s*\/\s*\d{2,4}|\d{1,2}\s*-\s*\d{1,2}\s*-\s*\d{2,4}|\d{1,2}\.\d{1,2}\.\d{2,4})(?!\d)/g;
const MOTIF_DATE_ISO = /(?<!\d)\d{4}\s*[-\/]\s*\d{1,2}\s*[-\/]\s*\d{1,2}(?!\d)/g;
const MOTIF_DATE_CONTEXTUELLE = /(?:^|[\s(:])(?:le|du|au|pour\s+le|[àa]\s+partir\s+du|jusqu['’]?\s*au|d[èe]s(?:\s+le)?|visible(?:\s+le)?|affich[ée]e?(?:\s+(?:le|au|[àa]\s+partir\s+du))?|affichage(?:\s+(?:le|du))?|publi[ée]e?(?:\s+le)?|diffus[ée]e?(?:\s+le)?|masqu[ée]e?(?:\s+jusqu['’]?au)?|cach[ée]e?(?:\s+jusqu['’]?au)?|programm[ée]e?(?:\s+(?:le|pour\s+le))?)\s*:?\s*(\d{1,2}\s*\/\s*\d{1,2})(?![\d.,])(?!\s*\/\s*\d)/gi;
const MOTIF_DATE_COURTE_HORAIRE = /(?<!\d)(\d{1,2}\s*\/\s*\d{1,2})(?=\s*(?:[àa]|-)?\s*\d{1,2}\s*[:hH]\s*\d{2}(?!\d))/g;
const MOTIF_HORAIRE = /(?<!\d)\d{1,2}\s*[:hH]\s*\d{2}(?!\d)/g;
const MOTIF_STATUT_SANS_NOTE = /\b(programm[ée]e?|visible|affich[ée]e?|affichage|diffus[ée]e?|publi[ée]e?|disponible|masqu[ée]e?|cach[ée]e?|en\s+attente|non\s+saisie|abs(?:ent)?|def(?:aillant)?|disp(?:ens[ée]e?)?|n\/?a)\b/i;

/**
 * Analyseur de chaînes de caractères pour les notes et coefficients OGE.
 */
export class StringParser {
    private static readonly GRADE_SPLIT_CHAR: string = "/";
    private static readonly STANDARDIZED_SCORE_BASE: number = 20;

    /**
     * Détermine si une fraction `numBrut/denBrut` correspond à une date calendrier `JJ/MM`
     * (et non à une note sur un barème) :
     * - uniquement des entiers purs de 1 à 2 chiffres (sans décimales `.` ou `,`),
     * - `1 <= jour <= 31` et `1 <= mois <= 12`,
     * - et au moins un indice fort : `jour > mois`, zéro initial sur le mois (`01`..`09`),
     *   ou zéro initial sur le jour avec mois à 2 chiffres (`05/12`).
     */
    public static EstFractionDate(numBrut: string, denBrut: string): boolean {
        const num = numBrut.trim();
        const den = denBrut.trim();
        if (!/^\d{1,2}$/.test(num) || !/^\d{1,2}$/.test(den)) {
            return false;
        }
        const jour = parseInt(num, 10);
        const mois = parseInt(den, 10);
        if (jour < 1 || jour > 31 || mois < 1 || mois > 12) {
            return false;
        }
        if (jour > mois) {
            return true;
        }
        if (den.length === 2 && den.startsWith("0")) {
            return true;
        }
        if (num.length === 2 && num.startsWith("0") && den.length === 2) {
            return true;
        }
        return false;
    }

    /**
     * Supprime les dates (`JJ/MM/AAAA`, `18/12`, `Affichée : 18/12`, etc.) et horaires
     * afin qu'ils ne soient jamais interprétés comme des notes fractionnaires (`15/12` -> `25/20`).
     *
     * @param texte Texte brut issu du DOM OGE.
     */
    public static NettoyerDatesEtHoraires(texte: string): string {
        if (!texte) {
            return "";
        }
        return texte
            .replace(MOTIF_DATE_COMPLETE, " ")
            .replace(MOTIF_DATE_ISO, " ")
            .replace(MOTIF_DATE_CONTEXTUELLE, " ")
            .replace(MOTIF_DATE_COURTE_HORAIRE, " ")
            .replace(MOTIF_HORAIRE, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    /**
     * Extrait la note et l'état de programmation éventuel d'une cellule de la page Détail (`detailsEtu.xhtml`).
     * Écarte explicitement les dates de diffusion (`15/12/2026`, `18/12`, `Note programmée le ...`) afin de
     * ne jamais transformer `18/12` en `30.00/20`.
     *
     * @param texteCellule Contenu textuel de la colonne Note.
     */
    public static ExtraireNoteCelluleDetail(texteCellule: string): NoteCelluleDetail {
        const texte = (texteCellule ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
        const dateCompleteMatch = new RegExp(MOTIF_DATE_COMPLETE.source).exec(texte)
            ?? new RegExp(MOTIF_DATE_ISO.source).exec(texte);
        const dateCourteCtxMatch = new RegExp(MOTIF_DATE_CONTEXTUELLE.source, "i").exec(texte);
        const dateCourteHoraireMatch = new RegExp(MOTIF_DATE_COURTE_HORAIRE.source, "i").exec(texte);
        const datePublication = dateCompleteMatch
            ? dateCompleteMatch[0].replace(/\s+/g, "")
            : (dateCourteCtxMatch?.[1] ?? dateCourteHoraireMatch?.[1] ?? null)?.replace(/\s+/g, "") ?? null;

        const estMotCleProgramme = /\b(programm[ée]e?|visible|affich[ée]e?|affichage|diffus[ée]e?|publi[ée]e?|disponible|masqu[ée]e?|cach[ée]e?|en\s+attente)\b/i.test(texte);
        const estProgrammee = Boolean(datePublication !== null || estMotCleProgramme);
        const aStatutSansNote = MOTIF_STATUT_SANS_NOTE.test(texte);

        const texteNettoye = this.NettoyerDatesEtHoraires(texte);
        const fractionMatch = texteNettoye.match(/(?<![\d/])(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)(?!\s*\/\s*\d)/);

        if (fractionMatch) {
            if (this.EstFractionDate(fractionMatch[1], fractionMatch[2])) {
                return {
                    noteBrute: null,
                    bareme: 20,
                    estProgrammee: true,
                    datePublication: datePublication ?? `${fractionMatch[1].trim()}/${fractionMatch[2].trim()}`
                };
            }
            const noteBrute = parseFloat(fractionMatch[1].replace(",", "."));
            const baremeParsed = parseFloat(fractionMatch[2].replace(",", "."));
            const bareme = Number.isFinite(baremeParsed) && baremeParsed > 0 ? baremeParsed : 20;
            return {
                noteBrute: Number.isFinite(noteBrute) && noteBrute >= 0 ? noteBrute : null,
                bareme,
                estProgrammee: false,
                datePublication
            };
        }

        if (aStatutSansNote || estProgrammee) {
            return {
                noteBrute: null,
                bareme: 20,
                estProgrammee,
                datePublication
            };
        }

        const nombreMatch = texteNettoye.match(/(\d+(?:[.,]\d+)?)/);
        const parsed = nombreMatch ? parseFloat(nombreMatch[1].replace(",", ".")) : null;
        return {
            noteBrute: parsed !== null && Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
            bareme: 20,
            estProgrammee: false,
            datePublication: null
        };
    }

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
        const texteNettoye = this.NettoyerDatesEtHoraires(insideText);
        if (!texteNettoye) return pairs;

        // Expression régulière robuste supportant multilignes, virgules/points, frontières strictes et coefficients optionnels
        const regex = /(?<![\d/])([0-9]+(?:[.,][0-9]+)?)\s*\/\s*([0-9]+(?:[.,][0-9]+)?)(?!\s*\/\s*\d)(?:\s*\(([^)]+)\))?/g;

        let match: RegExpExecArray | null;
        while ((match = regex.exec(texteNettoye)) !== null) {
            if (this.EstFractionDate(match[1], match[2])) {
                continue;
            }
            const rawScore = parseFloat(match[1].replace(",", "."));
            const baseScore = parseFloat(match[2].replace(",", "."));
            const coef = match[3] ? parseFloat(match[3].replace(/[()]/g, "").replace(",", ".").trim()) : 1;

            if (Number.isFinite(rawScore) && rawScore >= 0 && Number.isFinite(baseScore) && baseScore > 0) {
                pairs.push({
                    grade: (rawScore / baseScore) * this.STANDARDIZED_SCORE_BASE,
                    coefficient: (Number.isFinite(coef) && coef > 0) ? coef : 1
                });
            }
        }

        // Fallback historique repris directement d'OGE Parser v5.7 d'Helix (`helix7090`)
        // si la regex ne trouve rien (ex: structure inhabituelle)
        if (pairs.length === 0 && texteNettoye.includes(this.GRADE_SPLIT_CHAR)) {
            const cleanText = texteNettoye.replace(/\s/g, "");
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
     * @returns Note normalisée sur 20, ou `null` si le format est invalide ou correspond à une date
     */
    public static NormalizeGrade(baseGrade: string): number | null {
        if (!baseGrade) return null;
        const normalized = baseGrade.replace(",", ".").trim();
        if (
            new RegExp(MOTIF_DATE_COMPLETE.source).test(normalized)
            || new RegExp(MOTIF_DATE_ISO.source).test(normalized)
            || new RegExp(MOTIF_DATE_CONTEXTUELLE.source, "i").test(normalized)
            || new RegExp(MOTIF_DATE_COURTE_HORAIRE.source, "i").test(normalized)
            || MOTIF_STATUT_SANS_NOTE.test(normalized)
        ) {
            return null;
        }
        const split: string[] = normalized.split(this.GRADE_SPLIT_CHAR);
        if (split.length !== 2) return null;
        if (this.EstFractionDate(split[0], split[1])) {
            return null;
        }

        const val = parseFloat(split[0]);
        const base = parseFloat(split[1]);
        if (!Number.isFinite(val) || val < 0 || !Number.isFinite(base) || base <= 0) return null;

        return (val / base) * this.STANDARDIZED_SCORE_BASE;
    }
}
