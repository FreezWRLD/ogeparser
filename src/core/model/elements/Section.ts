import {Element} from "./Element";
import {Note} from "./Note";

/** Représente une Section d'évaluation (ex: TP, DS, Projet) */
export class Section extends Element {
    /**
     * Constructeur par défaut d'une Section
     * @param coefficient Coefficient de la section
     * @param notes Liste des notes de la section
     */
    public constructor(coefficient: number, notes: Note[]) {
        super(coefficient, notes);
    }
}
