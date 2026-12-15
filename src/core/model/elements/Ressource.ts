/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Elements/Ressource.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Element} from "./Element";
import {Section} from "./Section";

/** Représente une Ressource ou une SAÉ */
export class Ressource extends Element {
    private readonly nom: string;

    /**
     * Constructeur par défaut d'une Ressource
     * @param coefficient Coefficient de la ressource
     * @param sections Sections composant cette ressource
     * @param nom Intitulé de la ressource dans OGE
     */
    public constructor(coefficient: number, sections: Section[], nom: string = "") {
        super(coefficient, sections);
        this.nom = nom;
    }

    /** Intitulé de la ressource ou SAÉ */
    public get Nom(): string {
        return this.nom;
    }
}
