/**
 * Reproduit directement l'algorithme de moyenne pondérée brute d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg,
 * issu de `Element.GetAverage`) et dépend directement du type `GradeCoefficientPair`
 * — voir README.md (art. L122-6-1 CPI).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";
import {IGradeCalculationStrategy, ItemAverage, UECalculationParams} from "./IGradeCalculationStrategy";

/**
 * Stratégie de calcul originelle de l'extension OGE Parser (v5.7.0).
 * Calcule la moyenne de chaque UE par une moyenne pondérée brute de l'ensemble
 * des ressources et SAÉ, sans appliquer la pondération de pôle BUT (60/40).
 */
export class OriginCalculationStrategy implements IGradeCalculationStrategy {
    public readonly id: string = "origin";
    public readonly name: string = "Modèle Origine";
    public readonly description: string = "Calcul classique par moyenne pondérée directe de toutes les ressources et SAÉ";

    public calculateSectionAverage(notes: GradeCoefficientPair[]): number {
        return this.computeWeightedAverage(notes.map(n => ({ average: n.grade, coefficient: n.coefficient })));
    }

    public calculateResourceAverage(sections: ItemAverage[]): number {
        return this.computeWeightedAverage(sections);
    }

    public calculateUEAverage(params: UECalculationParams): number {
        // En version Origine, on calcule directement la moyenne de toutes les ressources sans séparer les pôles
        return this.computeWeightedAverage(params.resources);
    }

    public calculateSemesterAverage(ues: ItemAverage[]): number {
        return this.computeWeightedAverage(ues);
    }

    private computeWeightedAverage(items: ItemAverage[]): number {
        if (!items || items.length === 0) return NaN;

        let weightedSum = 0;
        let totalWeight = 0;

        for (const item of items) {
            if (!isNaN(item.average) && item.coefficient > 0) {
                weightedSum += item.average * item.coefficient;
                totalWeight += item.coefficient;
            }
        }

        if (totalWeight === 0) return NaN;
        return weightedSum / totalWeight;
    }
}
