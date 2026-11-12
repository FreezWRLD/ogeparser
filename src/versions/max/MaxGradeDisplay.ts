import {MixedGradeDisplay} from "../mixed/MixedGradeDisplay";
import {Semestre} from "../../core/model/elements/Semestre";
import {IGradeCalculationStrategy} from "../../core/model/strategies/IGradeCalculationStrategy";
import {MaxDashboard} from "./MaxDashboard";

/**
 * Affichage des résultats pour la version Max :
 * Combine l'affichage standard + le sélecteur Mixed + le Dashboard moderne
 */
export class MaxGradeDisplay extends MixedGradeDisplay {
    private dashboard: MaxDashboard | null = null;
    private readonly onStrategyChangedCallback: (strategy: IGradeCalculationStrategy) => void;
    private initialStrategyId: string;

    public constructor(
        onStrategyChange: (strategy: IGradeCalculationStrategy) => void,
        initialStrategyId: string = "fixed"
    ) {
        super((strategy) => {
            if (this.dashboard) {
                this.dashboard.SetStrategy(strategy.id);
            }
            onStrategyChange(strategy);
        }, initialStrategyId);

        this.onStrategyChangedCallback = onStrategyChange;
        this.initialStrategyId = initialStrategyId;
    }

    public override DisplayGrades(semester: Semestre): void {
        super.DisplayGrades(semester);

        if (!this.dashboard) {
            this.dashboard = new MaxDashboard(
                semester,
                (strat) => {
                    this.SetActiveStrategy(strat.id);
                    this.onStrategyChangedCallback(strat);
                },
                this.initialStrategyId
            );
        } else {
            this.dashboard.Update(semester);
        }
    }

    public override UpdateGrades(semester: Semestre): void {
        super.UpdateGrades(semester);
        if (this.dashboard) {
            this.dashboard.Update(semester);
        }
    }
}
