/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/LogicLayer/Factories/SemesterFactory.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendu par Joachim (`FreezWRLD`) avec l'injection de `IGradeCalculationStrategy` et des coefficients de pôles.
 */
import {Note} from "../elements/Note";
import {Ressource} from "../elements/Ressource";
import {Section} from "../elements/Section";
import {Semestre} from "../elements/Semestre";
import {UE} from "../elements/UE";
import {GradeParser} from "../parsing/GradeParser";
import {IGradeCalculationStrategy} from "../strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../strategies/OriginCalculationStrategy";

/**
 * Fabrique d'arborescence du Semestre à partir du DOM OGE
 */
export class SemesterFactory {
    private readonly strategy: IGradeCalculationStrategy;

    public constructor(strategy: IGradeCalculationStrategy = new OriginCalculationStrategy()) {
        this.strategy = strategy;
    }

    /**
     * Parse la page et retourne l'objet Semestre complet
     */
    public GetSemester(): Semestre {
        return new Semestre(this.buildUEs(), this.strategy);
    }

    private buildUEs(): UE[] {
        const count: number = GradeParser.Instance.UECount;
        return [...Array(count).keys()].map(ix => {
            const coef: number = GradeParser.Instance.UECoefficient(ix);
            const saeIx: number = GradeParser.Instance.SaeIndex(ix);
            const ressources: Ressource[] = this.buildRessources(ix);
            const name: string = GradeParser.Instance.UEName(ix);
            const poleCC: number = GradeParser.Instance.PoleCCCoefficient(ix);
            const poleSAE: number = GradeParser.Instance.PoleSAECoefficient(ix);

            return new UE(coef, ressources, saeIx, name, this.strategy, poleCC, poleSAE);
        });
    }

    private buildRessources(ue: number): Ressource[] {
        const count: number = GradeParser.Instance.RessourceCount(ue);
        return [...Array(count).keys()].map(ix => {
            return new Ressource(
                GradeParser.Instance.RessourceCoefficient(ue, ix),
                this.buildSections(ue, ix)
            );
        });
    }

    private buildSections(ue: number, res: number): Section[] {
        const count: number = GradeParser.Instance.SectionCount(ue, res);
        return [...Array(count).keys()].map(ix => {
            return new Section(
                GradeParser.Instance.SectionCoefficient(ue, res, ix),
                this.buildGrades(ue, res, ix)
            );
        });
    }

    private buildGrades(ue: number, res: number, sect: number): Note[] {
        return GradeParser.Instance.GetGrades(ue, res, sect).map(n => new Note(n));
    }
}
