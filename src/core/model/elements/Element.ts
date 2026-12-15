/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Element.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Extension ultérieure par Joachim (`FreezWRLD`) : délégation vers `calculerMoyennePonderee` et retour `number | null`.
 */
import {calculerMoyennePonderee} from "../math/MoyennePonderee";

/** Classe abstraite représentant un élément dans le système de gestion des notes de OGE */
export abstract class Element {
    private readonly coefficient: number;
    private readonly subElements: Element[];

    /**
     * Constructeur par défaut
     * @param coef Coefficient de l'élément
     * @param subElements Sous-éléments de cet élément
     */
    protected constructor(coef: number, subElements: Element[]) {
        this.coefficient = coef;
        this.subElements = subElements;
    }

    /** Moyenne de l'élément, ou `null` si aucune note exploitable */
    public get Average(): number | null {
        return this.GetAverage(this.subElements);
    }

    /** Coefficient de l'élément */
    public get Coefficient(): number {
        return this.coefficient;
    }

    /** Sous-éléments de cet élément */
    public get SubElements(): Element[] {
        return this.subElements;
    }

    /**
     * Calcule la moyenne des éléments donnés via la fonction mutualisée `calculerMoyennePonderee`.
     * @param elements Éléments à calculer
     * @returns Moyenne non formatée des éléments, ou `null` si vide ou sans notes
     */
    protected GetAverage(elements: readonly Element[]): number | null {
        return calculerMoyennePonderee(
            elements.map(el => ({moyenne: el.Average, coefficient: el.Coefficient}))
        );
    }
}
