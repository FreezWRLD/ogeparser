import {GradeParser} from "../model/parsing/GradeParser";
import {Semestre} from "../model/elements/Semestre";
import {SemesterFactory} from "../model/factories/SemesterFactory";
import {IGradeCalculationStrategy} from "../model/strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../model/strategies/OriginCalculationStrategy";
import {GradeDisplay} from "../view/GradeDisplay";
import {MainPageGradeDisplay} from "../view/MainPageGradeDisplay";

/**
 * Orchestrateur principal de parsing et d'affichage pour OGE Parser
 */
export class Content {
    private strategy: IGradeCalculationStrategy;
    private readonly gradeDisplay: GradeDisplay;
    private semester: Semestre | null = null;

    public constructor(
        strategy: IGradeCalculationStrategy = new OriginCalculationStrategy(),
        gradeDisplay: GradeDisplay = new MainPageGradeDisplay()
    ) {
        this.strategy = strategy;
        this.gradeDisplay = gradeDisplay;
    }

    /** Démarre le traitement de la page */
    public Setup(): Semestre {
        this.semester = this.ProcessSemester();
        this.Display(this.semester);
        return this.semester;
    }

    /** Récupère le semestre actuel parsé */
    public get Semester(): Semestre | null {
        return this.semester;
    }

    /** Permet de basculer la stratégie de calcul en temps réel et de rafraîchir l'affichage */
    public SwitchStrategy(newStrategy: IGradeCalculationStrategy): void {
        this.strategy = newStrategy;
        if (this.semester) {
            this.semester.Strategy = newStrategy;
            if (this.gradeDisplay.UpdateGrades) {
                this.gradeDisplay.UpdateGrades(this.semester);
            } else {
                this.gradeDisplay.DisplayGrades(this.semester);
            }
        }
    }

    private ProcessSemester(): Semestre {
        GradeParser.Reset();
        return new SemesterFactory(this.strategy).GetSemester();
    }

    private Display(semester: Semestre): void {
        this.gradeDisplay.DisplayWarning();
        this.gradeDisplay.DisplayGrades(semester);
    }
}
