/**
 * Élément pondéré utilisé pour le calcul d'une moyenne.
 */
export interface ElementPondere {
    /** Moyenne ou valeur de l'élément, ou `null` si absente/non calculable. */
    readonly moyenne: number | null;
    /** Coefficient appliqué à l'élément (strictement positif pour être pris en compte). */
    readonly coefficient: number;
}

/**
 * Calcule la moyenne pondérée d'une liste d'éléments en ignorant les valeurs absentes (`null`),
 * non finies ou de coefficient inférieur ou égal à 0.
 *
 * @param elements Liste d'éléments pondérés à agréger.
 * @returns La moyenne pondérée calculée, ou `null` si aucun élément valide n'est exploitable.
 */
export function calculerMoyennePonderee(elements: readonly ElementPondere[]): number | null {
    let sommePonderee = 0;
    let sommeCoefficients = 0;

    for (const element of elements) {
        if (
            element.moyenne !== null
            && Number.isFinite(element.moyenne)
            && Number.isFinite(element.coefficient)
            && element.coefficient > 0
        ) {
            sommePonderee += element.moyenne * element.coefficient;
            sommeCoefficients += element.coefficient;
        }
    }

    return sommeCoefficients > 0 ? sommePonderee / sommeCoefficients : null;
}
