/**
 * Reconstruit par rétro-ingénierie depuis `src/Model/LogicLayer/Factories/SemesterFactory.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendu par Joachim (`FreezWRLD`) avec l'injection de `IGradeParser` et `IUECalculationStrategy`
 * ainsi que la conservation des noms de ressources/sections et des coefficients de pôles.
 */
import {Note} from "../elements/Note";
import {Ressource} from "../elements/Ressource";
import {Section} from "../elements/Section";
import {Semestre} from "../elements/Semestre";
import {UE} from "../elements/UE";
import {IGradeParser} from "../parsing/IGradeParser";
import {IUECalculationStrategy} from "../strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../strategies/StrategieCalculPolesBUT";

/**
 * Fabrique d'arborescence du Semestre à partir d'un analyseur de notes `IGradeParser`.
 */
export class SemesterFactory {
    private readonly gradeParser: IGradeParser;
    private readonly strategy: IUECalculationStrategy;

    /**
     * Crée une fabrique de semestre en injectant l'analyseur et la stratégie de calcul d'UE.
     *
     * @param gradeParser Analyseur des notes et coefficients.
     * @param strategy Stratégie de calcul des moyennes d'UE.
     */
    public constructor(
        gradeParser: IGradeParser,
        strategy: IUECalculationStrategy = new StrategieCalculPolesBUT()
    ) {
        this.gradeParser = gradeParser;
        this.strategy = strategy;
    }

    /**
     * Parse la page et retourne l'objet `Semestre` complet.
     */
    public GetSemester(): Semestre {
        return new Semestre(this.buildUEs(), this.strategy);
    }

    private buildUEs(): UE[] {
        const count: number = this.gradeParser.UECount;
        return [...Array(count).keys()].map(ix => {
            const coef: number = this.gradeParser.UECoefficient(ix);
            const saeIx: number = this.gradeParser.SaeIndex(ix);
            const ressources: Ressource[] = this.buildRessources(ix);
            const name: string = this.gradeParser.UEName(ix);
            const poleCC: number = this.gradeParser.PoleCCCoefficient(ix);
            const poleSAE: number = this.gradeParser.PoleSAECoefficient(ix);

            return new UE(coef, ressources, saeIx, name, this.strategy, poleCC, poleSAE);
        });
    }

    private buildRessources(ue: number): Ressource[] {
        const count: number = this.gradeParser.RessourceCount(ue);
        return [...Array(count).keys()].map(ix => {
            return new Ressource(
                this.gradeParser.RessourceCoefficient(ue, ix),
                this.buildSections(ue, ix),
                this.gradeParser.RessourceName(ue, ix)
            );
        });
    }

    private buildSections(ue: number, res: number): Section[] {
        const count: number = this.gradeParser.SectionCount(ue, res);
        return [...Array(count).keys()].map(ix => {
            return new Section(
                this.gradeParser.SectionCoefficient(ue, res, ix),
                this.buildGrades(ue, res, ix),
                this.gradeParser.SectionName(ue, res, ix)
            );
        });
    }

    private buildGrades(ue: number, res: number, sect: number): Note[] {
        return this.gradeParser.GetGrades(ue, res, sect).map(n => new Note(n));
    }
}
