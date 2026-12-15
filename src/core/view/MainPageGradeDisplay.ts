/**
 * Classe (`GRADE_WARNING_BASE_ID`, `GRADE_WARNING_DATE_FORMAT`, `GRADE_WARNING_PATH`, texte
 * d'avertissement de `DisplayWarning` et `DisplayGrades`) reconstruite par rétro-ingénierie depuis
 * `src/View/GradeDisplay/MainPage/MainPageGradeDisplay.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Sécurisée via `replaceChildren` et adaptée avec l'injection de `IViewParser` par Joachim (`FreezWRLD`).
 */
import {Semestre} from "../model/elements/Semestre";
import {GradeDisplay} from "./GradeDisplay";
import {IViewParser} from "../model/parsing/IViewParser";
import {Parser} from "../model/parsing/Parser";
import {ViewParser} from "../model/parsing/ViewParser";
import {MainPageGradeView} from "./MainPageGradeView";

/**
 * Affichage des résultats sur la page principale OGE.
 */
export class MainPageGradeDisplay implements GradeDisplay {
    private readonly GRADE_WARNING_BASE_ID: string = "mainBilanForm:bilanAvantJuryMobilePanel1";
    private readonly GRADE_WARNING_DATE_FORMAT: RegExp = /\d{1,2} .+ 20\d\d/;
    private readonly GRADE_WARNING_PATH: number[] = [0, 0, 1];
    private readonly creerViewParser: () => IViewParser;

    /**
     * Crée le gestionnaire d'affichage principal en recevant une fabrique d'analyseur de vue.
     *
     * @param creerViewParser Fabrique fournissant un `IViewParser` frais à chaque rendu.
     */
    public constructor(creerViewParser: () => IViewParser = () => new ViewParser()) {
        this.creerViewParser = creerViewParser;
    }

    public DisplayWarning(): void {
        const warningDiv: HTMLElement | null = document.getElementById(this.GRADE_WARNING_BASE_ID);

        let semesterEndDate: string | undefined;
        if (warningDiv && warningDiv.textContent != null) {
            const base = warningDiv.textContent.replace(/\n/g, "").trim();
            semesterEndDate = base.match(this.GRADE_WARNING_DATE_FORMAT)?.[0];
        }

        if (warningDiv) {
            try {
                const target = Parser.GetChild(warningDiv, this.GRADE_WARNING_PATH);
                const boldVraies = document.createElement("b");
                boldVraies.textContent = "vraies";
                const boldDisclaimer = document.createElement("b");
                boldDisclaimer.textContent = "Tout ce qui est produit par l'extension est une estimation et n'a aucune réelle valeur officielle.";
                target.replaceChildren(
                    document.createTextNode("Important : Les "),
                    boldVraies,
                    document.createTextNode(` moyennes et classements ne seront visibles qu'à partir du ${semesterEndDate ?? ""}.`),
                    document.createElement("br"),
                    document.createTextNode("\u2003\u2003"),
                    boldDisclaimer
                );
            } catch {
                // Ignore si la hiérarchie du bloc remarque diffère légèrement
            }
        }
    }

    public DisplayGrades(semester: Semestre): void {
        const viewParser = this.creerViewParser();
        if (!viewParser.AreGradesShown) {
            MainPageGradeView.AddGradeResultsToPage(semester, viewParser);
        }
    }
}
