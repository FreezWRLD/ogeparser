/**
 * Interface ajoutée par Joachim (`FreezWRLD`), dépendant directement du type `GradeCoefficientPair`
 * et de la hiérarchie de calcul (`Section` / `Ressource` / `UE` / `Semestre`) issus de la
 * rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`, Chrome Web Store ID:
 * pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

export interface ItemAverage {
    average: number;
    coefficient: number;
}

export interface UECalculationParams {
    resources: ItemAverage[];
    ccAverage: number;
    saeAverage: number;
    poleCCCoeff?: number;
    poleSAECoeff?: number;
}

/**
 * Interface définissant la stratégie de calcul des moyennes
 */
export interface IGradeCalculationStrategy {
    readonly id: string;
    readonly name: string;
    readonly description: string;

    /**
     * Calcule la moyenne d'une section à partir des paires note/coefficient
     */
    calculateSectionAverage(notes: GradeCoefficientPair[]): number;

    /**
     * Calcule la moyenne d'une ressource à partir de ses sections
     */
    calculateResourceAverage(sections: ItemAverage[]): number;

    /**
     * Calcule la moyenne d'une UE à partir de ses composantes
     */
    calculateUEAverage(params: UECalculationParams): number;

    /**
     * Calcule la moyenne générale du semestre à partir des UEs
     */
    calculateSemesterAverage(ues: ItemAverage[]): number;
}
