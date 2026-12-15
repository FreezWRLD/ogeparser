/**
 * Base (`Semestre extends Element`, `UEList`) reconstruite par rétro-ingénierie depuis
 * `src/Model/Types/Grades/Elements/Semestre.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `IGradeCalculationStrategy`, `Average`,
 * `AreAllUEsValidated`, `IsSemesterPassable` et `ECTSValidated`.
 */
import {Element} from "./Element";
import {UE} from "./UE";
import {IGradeCalculationStrategy} from "../strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../strategies/OriginCalculationStrategy";

/** Représente un Semestre universitaire */
export class Semestre extends Element {
    private strategy: IGradeCalculationStrategy;

    /**
     * Constructeur par défaut d'un Semestre
     * @param ueList Liste des UE du semestre
     * @param strategy Stratégie de calcul des moyennes
     */
    public constructor(
        ueList: UE[],
        strategy: IGradeCalculationStrategy = new OriginCalculationStrategy()
    ) {
        super(1, ueList);
        this.strategy = strategy;
        this.syncStrategy();
    }

    /** Liste des UE du semestre (issu du modèle original d'Helix / helix7090) */
    public get UEList(): UE[] {
        return this.SubElements as UE[];
    }

    // --- Extensions ajoutées par Joachim (FreezWRLD) : stratégie de calcul, validation & ECTS ---

    public get Strategy(): IGradeCalculationStrategy {
        return this.strategy;
    }

    public set Strategy(strategy: IGradeCalculationStrategy) {
        this.strategy = strategy;
        this.syncStrategy();
    }

    private syncStrategy(): void {
        this.UEList.forEach(ue => {
            ue.Strategy = this.strategy;
        });
    }

    /** Moyenne générale du semestre */
    public override get Average(): number {
        const ueAverages = this.UEList.map(ue => ({
            average: ue.Average,
            coefficient: ue.Coefficient
        }));

        return this.strategy.calculateSemesterAverage(ueAverages);
    }

    /** Indique si toutes les UEs sont strictement validées (>= 10) */
    public get AreAllUEsValidated(): boolean {
        return this.UEList.every(ue => !isNaN(ue.Average) && ue.Average >= 10);
    }

    /** Indique si le semestre est compensable ou validé (Moyenne >= 10 et aucune UE < 8) */
    public get IsSemesterPassable(): boolean {
        const avg = this.Average;
        if (isNaN(avg) || avg < 10) return false;
        return this.UEList.every(ue => isNaN(ue.Average) || ue.Average >= 8);
    }

    /** Compte les crédits ECTS potentiellement acquis (ex: 30 ECTS au total si validé) */
    public get ECTSValidated(): number {
        const total = 30;
        const count = this.UEList.length;
        if (count === 0) return 0;
        const ectsPerUE = total / count;
        return this.UEList.filter(ue => !isNaN(ue.Average) && ue.Average >= 10).length * ectsPerUE;
    }
}
