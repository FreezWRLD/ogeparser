/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/Types/Grades/Element.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Extension ultérieure par Joachim (`FreezWRLD`) : garde `coefficientSum > 0`.
 */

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

    /** Moyenne de l'élément */
    public get Average(): number {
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
     * Calcule la moyenne des éléments donnés
     * @param elements Éléments à calculer
     * @returns Moyenne non formatée des éléments, NaN si vide ou sans notes
     */
    protected GetAverage(elements: Element[]): number {
        let actualAverage: number = NaN;

        if (elements.length > 0) {
            let averagesSum: number = 0;
            let coefficientSum: number = 0;

            elements.forEach(el => {
                const avg: number = el.Average;
                if (!isNaN(avg)) {
                    const coef: number = el.Coefficient;
                    averagesSum += avg * coef;
                    coefficientSum += coef;
                }
            });

            if (coefficientSum > 0) {
                actualAverage = averagesSum / coefficientSum;
            }
        }

        return actualAverage;
    }
}
