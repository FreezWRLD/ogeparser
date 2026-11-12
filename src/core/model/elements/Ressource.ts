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
