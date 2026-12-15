/**
 * Stratégie ajoutée par Joachim (`FreezWRLD`) pour la pondération BUT 60/40, étendant le
 * modèle de calcul et dépendant directement de `GradeCoefficientPair` issus de la rétro-ingénierie
 * d'OGE Parser v5.7 créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";
import {IGradeCalculationStrategy, ItemAverage, UECalculationParams} from "./IGradeCalculationStrategy";

/**
 * Stratégie de calcul corrigée (Fixed).
 * Intègre la pondération officielle par Pôles du BUT (Pôle Ressources + Pôle SAÉ)
 * avec prise en compte des coefficients respectifs des pôles (ex. 60.0 / 40.0).
 * Prête à être affinée selon les conclusions de l'enquête utilisateur.
 */
export class FixedCalculationStrategy implements IGradeCalculationStrategy {
    public readonly id: string = "fixed";
    public readonly name: string = "Modèle Corrigé (BUT)";
    public readonly description: string = "Calcul officiel avec pondération des Pôles Ressources et SAÉ (ex: 60/40) et moyenne générale";

    public calculateSectionAverage(notes: GradeCoefficientPair[]): number {
        return this.computeWeightedAverage(notes.map(n => ({ average: n.grade, coefficient: n.coefficient })));
    }

    public calculateResourceAverage(sections: ItemAverage[]): number {
        return this.computeWeightedAverage(sections);
    }

    /**
     * Calcule la moyenne de l'UE en utilisant la pondération des pôles BUT.
     */
    public calculateUEAverage(params: UECalculationParams): number {
        const hasCC = !isNaN(params.ccAverage);
        const hasSAE = !isNaN(params.saeAverage);

        // Si aucun pôle n'a de note saisie
        if (!hasCC && !hasSAE) {
            return NaN;
        }

        // Coefficients des pôles (avec valeurs par défaut 60 et 40 si non trouvés dans le DOM)
        const coeffCC = (params.poleCCCoeff && params.poleCCCoeff > 0) ? params.poleCCCoeff : 60;
        const coeffSAE = (params.poleSAECoeff && params.poleSAECoeff > 0) ? params.poleSAECoeff : 40;

        // Si les deux pôles ont des notes
        if (hasCC && hasSAE) {
            const totalCoeff = coeffCC + coeffSAE;
            if (totalCoeff === 0) return NaN;
            return (params.ccAverage * coeffCC + params.saeAverage * coeffSAE) / totalCoeff;
        }

        // Si seul le CC a des notes
        if (hasCC && !hasSAE) {
            return params.ccAverage;
        }

        // Si seule la SAÉ a des notes
        return params.saeAverage;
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
