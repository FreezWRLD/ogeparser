/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Elements/Section.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Element} from "./Element";
import {Note} from "./Note";

/** Représente une Section d'évaluation (ex: TP, DS, Projet) */
export class Section extends Element {
    private readonly nom: string;

    /**
     * Constructeur par défaut d'une Section
     * @param coefficient Coefficient de la section
     * @param notes Liste des notes de la section
     * @param nom Intitulé de la section dans OGE
     */
    public constructor(coefficient: number, notes: Note[], nom: string = "") {
        super(coefficient, notes);
        this.nom = nom;
    }

    /** Intitulé de la section */
    public get Nom(): string {
        return this.nom;
    }
}
