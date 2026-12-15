/**
 * Structure principale (`UE extends Element`, `saeIndex`, `name`, `Name`, `SAEIndex`,
 * `Details`, `Ressources`, `CCRessources`, `SAERessources`, `GlobalCCAverage`, `GlobalSAEAverage`,
 * `CCAverages`, `SAEAverages`) reconstruite par rétro-ingénierie depuis
 * `src/Model/Types/Grades/Elements/UE.ts` de l'extension originale OGE Parser v5.7 créée par
 * Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `IUECalculationStrategy`, `poleCCCoeff`, `poleSAECoeff`, `ects` et `number | null`.
 */
import {UEDetails} from "../types/UEDetails";
import {Element} from "./Element";
import {Ressource} from "./Ressource";
import {IUECalculationStrategy} from "../strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../strategies/StrategieCalculPolesBUT";

/** Représente une Unité d'Enseignement (UE) */
export class UE extends Element {
    private readonly saeIndex: number;
    private readonly name: string;
    private readonly poleCCCoeff: number;
    private readonly poleSAECoeff: number;
    private readonly ects: number | null;
    private strategy: IUECalculationStrategy;

    /**
     * Constructeur d'une UE
     * @param coefficient Coefficient de l'UE
     * @param ressources Ressources de l'UE
     * @param saeIndex Index de séparation des ressources de SAÉ (-1 si aucune)
     * @param name Nom de l'UE
     * @param strategy Stratégie de calcul utilisée pour l'UE
     * @param poleCCCoeff Coefficient du Pôle Ressources (ex: 60)
     * @param poleSAECoeff Coefficient du Pôle SAÉ (ex: 40)
     * @param ects Crédits ECTS de l'UE s'ils sont connus, sinon `null`
     */
    public constructor(
        coefficient: number,
        ressources: Ressource[],
        saeIndex: number,
        name: string = "",
        strategy: IUECalculationStrategy = new StrategieCalculPolesBUT(),
        poleCCCoeff: number = 60,
        poleSAECoeff: number = 40,
        ects: number | null = null
    ) {
        super(coefficient, ressources);
        this.saeIndex = saeIndex;
        this.name = name;
        this.strategy = strategy;
        this.poleCCCoeff = poleCCCoeff;
        this.poleSAECoeff = poleSAECoeff;
        this.ects = ects;
    }

    /** Permet de basculer la stratégie de calcul dynamiquement */
    public set Strategy(strategy: IUECalculationStrategy) {
        this.strategy = strategy;
    }

    /** Stratégie de calcul de l'UE */
    public get Strategy(): IUECalculationStrategy {
        return this.strategy;
    }

    /** Nom de l'UE */
    public get Name(): string {
        return this.name;
    }

    /** Crédits ECTS de l'UE s'ils sont renseignés */
    public get Ects(): number | null {
        return this.ects;
    }

    /** Index de la première ressource SAÉ */
    public get SAEIndex(): number {
        return (this.saeIndex !== -1) ? this.saeIndex : this.Ressources.length;
    }

    /** Moyenne globale de l'UE calculée selon la stratégie active, ou `null` */
    public override get Average(): number | null {
        const resourceItems = this.Ressources.map(r => ({
            moyenne: r.Average,
            coefficient: r.Coefficient
        }));

        return this.strategy.calculerMoyenneUE({
            ressources: resourceItems,
            moyenneCC: this.GlobalCCAverage,
            moyenneSAE: this.GlobalSAEAverage,
            coeffPoleCC: this.poleCCCoeff,
            coeffPoleSAE: this.poleSAECoeff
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
            PoleSAECoeff: this.poleSAECoeff,
            Ects: this.ects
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

    public get GlobalCCAverage(): number | null {
        return this.GetAverage(this.CCRessources);
    }

    public get GlobalSAEAverage(): number | null {
        return this.GetAverage(this.SAERessources);
    }

    public get CCAverages(): (number | null)[] {
        return this.CCRessources.map(r => r.Average);
    }

    public get SAEAverages(): (number | null)[] {
        return this.SAERessources.map(r => r.Average);
    }
}
