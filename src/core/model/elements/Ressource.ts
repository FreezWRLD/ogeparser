/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Elements/Ressource.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Element} from "./Element";
import {Section} from "./Section";

/** Représente une Ressource ou une SAÉ */
export class Ressource extends Element {
    /**
     * Constructeur par défaut d'une Ressource
     * @param coefficient Coefficient de la ressource
     * @param sections Sections composant cette ressource
     */
    public constructor(coefficient: number, sections: Section[]) {
        super(coefficient, sections);
    }
}
