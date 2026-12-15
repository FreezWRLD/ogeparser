/**
 * Structure principale (`UE extends Element`, `saeIndex`, `name`, `Name`, `SAEIndex`,
 * `Details`, `Ressources`, `CCRessources`, `SAERessources`, `GlobalCCAverage`, `GlobalSAEAverage`,
 * `CCAverages`, `SAEAverages`) reconstruite par rétro-ingénierie depuis
 * `src/Model/Types/Grades/Elements/UE.ts` de l'extension originale OGE Parser v5.7 créée par
 * Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `IGradeCalculationStrategy`, `poleCCCoeff` et `poleSAECoeff`.
 */
import {UEDetails} from "../types/UEDetails";
import {Element} from "./Element";
import {Ressource} from "./Ressource";
import {IGradeCalculationStrategy} from "../strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../strategies/OriginCalculationStrategy";

/** Représente une Unité d'Enseignement (UE) */
export class UE extends Element {
    private readonly saeIndex: number;
    private readonly name: string;
    private readonly poleCCCoeff: number;
    private readonly poleSAECoeff: number;
    private strategy: IGradeCalculationStrategy;

    /**
     * Constructeur d'une UE
     * @param coefficient Coefficient de l'UE
     * @param ressources Ressources de l'UE
     * @param saeIndex Index de séparation des ressources de SAÉ (-1 si aucune)
     * @param name Nom de l'UE
     * @param strategy Stratégie de calcul utilisée
     * @param poleCCCoeff Coefficient du Pôle Ressource (ex: 60)
     * @param poleSAECoeff Coefficient du Pôle SAÉ (ex: 40)
     */
    public constructor(
        coefficient: number,
        ressources: Ressource[],
        saeIndex: number,
        name: string = "",
        strategy: IGradeCalculationStrategy = new OriginCalculationStrategy(),
        poleCCCoeff: number = 60,
        poleSAECoeff: number = 40
    ) {
        super(coefficient, ressources);
        this.saeIndex = saeIndex;
        this.name = name;
        this.strategy = strategy;
        this.poleCCCoeff = poleCCCoeff;
        this.poleSAECoeff = poleSAECoeff;
    }

    /** Permet de basculer la stratégie de calcul dynamiquement */
    public set Strategy(strategy: IGradeCalculationStrategy) {
        this.strategy = strategy;
    }

    public get Strategy(): IGradeCalculationStrategy {
        return this.strategy;
    }

    /** Nom de l'UE */
    public get Name(): string {
        return this.name;
    }

    /** Index de la première ressource SAÉ */
    public get SAEIndex(): number {
        return (this.saeIndex !== -1) ? this.saeIndex : this.Ressources.length;
    }

    /** Moyenne globale de l'UE calculée selon la stratégie active */
    public override get Average(): number {
        const resourceItems = this.Ressources.map(r => ({
            average: r.Average,
            coefficient: r.Coefficient
        }));

        return this.strategy.calculateUEAverage({
            resources: resourceItems,
            ccAverage: this.GlobalCCAverage,
            saeAverage: this.GlobalSAEAverage,
            poleCCCoeff: this.poleCCCoeff,
            poleSAECoeff: this.poleSAECoeff
        });
    }

    /** Résultats détaillés de l'UE */
    public get Details(): UEDetails {
        return {
            Name: this.Name,
            UEResult: this.Average,
            CCResult: this.GlobalCCAverage,
            SAEResult: this.GlobalSAEAverage,
            AllCCResults: this.CCAverages,
            AllSAEResults: this.SAEAverages,
            Coefficient: this.Coefficient,
            PoleCCCoeff: this.poleCCCoeff,
            PoleSAECoeff: this.poleSAECoeff
        };
    }

    public get Ressources(): Ressource[] {
        return this.SubElements as Ressource[];
    }

    public get CCRessources(): Ressource[] {
        const n: number = Math.min(this.SAEIndex, this.Ressources.length);
        const list: Ressource[] = [];
        for (let i = 0; i < n; i++) {
            list.push(this.Ressources[i]);
        }
        return list;
    }

    public get SAERessources(): Ressource[] {
        const list: Ressource[] = [];
        const begin: number = this.SAEIndex;
        if (begin > -1) {
            for (let i = begin; i < this.Ressources.length; i++) {
                list.push(this.Ressources[i]);
            }
        }
        return list;
    }

    public get GlobalCCAverage(): number {
        return this.GetAverage(this.CCRessources);
    }

    public get GlobalSAEAverage(): number {
        return this.GetAverage(this.SAERessources);
    }

    public get CCAverages(): number[] {
        return this.CCRessources.map(r => r.Average);
    }

    public get SAEAverages(): number[] {
        return this.SAERessources.map(r => r.Average);
    }
}
