/**
 * Base (`Semestre extends Element`, `UEList`) reconstruite par rétro-ingénierie depuis
 * `src/Model/Types/Grades/Elements/Semestre.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `IUECalculationStrategy`.
 */
import {Element} from "./Element";
import {UE} from "./UE";
import {IUECalculationStrategy} from "../strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../strategies/StrategieCalculPolesBUT";

/** Représente un Semestre universitaire */
export class Semestre extends Element {
    private strategy: IUECalculationStrategy;

    /**
     * Constructeur par défaut d'un Semestre
     * @param ueList Liste des UE du semestre
     * @param strategy Stratégie de calcul des moyennes d'UE
     */
    public constructor(
        ueList: UE[],
        strategy: IUECalculationStrategy = new StrategieCalculPolesBUT()
    ) {
        super(1, ueList);
        this.strategy = strategy;
        this.syncStrategy();
    }

    /** Liste des UE du semestre (issu du modèle original d'Helix / helix7090) */
    public get UEList(): UE[] {
        return this.SubElements as UE[];
    }

    // --- Extensions ajoutées par Joachim (FreezWRLD) : stratégie de calcul des UE ---

    /** Stratégie de calcul active pour les UE du semestre */
    public get Strategy(): IUECalculationStrategy {
        return this.strategy;
    }

    public set Strategy(strategy: IUECalculationStrategy) {
        this.strategy = strategy;
        this.syncStrategy();
    }

    private syncStrategy(): void {
        this.UEList.forEach(ue => {
            ue.Strategy = this.strategy;
        });
    }

    /** Compte les crédits ECTS potentiellement acquis (remplacé dans la PR logique métier BUT) */
    public get ECTSValidated(): number {
        const total = 30;
        const count = this.UEList.length;
        if (count === 0) return 0;
        const ectsPerUE = total / count;
        return this.UEList.filter(ue => ue.Average !== null && ue.Average >= 10).length * ectsPerUE;
    }
}
