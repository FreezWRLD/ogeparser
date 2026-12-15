/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Elements/Note.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Element} from "./Element";
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/** Représente une Note */
export class Note extends Element {
    private readonly grade: number | null;

    /**
     * Constructeur par défaut d'une Note
     * @param grade Paire de la note sur 20 et de son coefficient
     */
    public constructor(grade: GradeCoefficientPair) {
        super(grade.coefficient, []);
        this.grade = Number.isFinite(grade.grade) ? grade.grade : null;
    }

    /** Valeur de la note sur 20, ou `null` si invalide */
    public override get Average(): number | null {
        return this.grade;
    }
}
