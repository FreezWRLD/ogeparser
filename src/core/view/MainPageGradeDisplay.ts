import {Semestre} from "../model/elements/Semestre";
import {GradeDisplay} from "./GradeDisplay";
import {ViewParser} from "../model/parsing/ViewParser";
import {MainPageGradeView} from "./MainPageGradeView";

/**
 * Affichage des résultats sur la page principale OGE
 */
export class MainPageGradeDisplay implements GradeDisplay {
    private readonly GRADE_WARNING_BASE_ID: string = "mainBilanForm:bilanAvantJuryMobilePanel1";
    private readonly GRADE_WARNING_DATE_FORMAT: RegExp = new RegExp(/\d{1,2} .+ 20\d\d/);
    private readonly GRADE_WARNING_PATH: number[] = [0, 0, 1];

    public DisplayWarning(): void {
        const warningDiv: HTMLElement | null = document.getElementById(this.GRADE_WARNING_BASE_ID);

        let finalText: string | undefined = undefined;
        if (warningDiv && warningDiv.textContent != null) {
            let base: string = warningDiv.textContent;
            base = base.replace(/\n/g, "");
            base = base.trim();

            const semesterEndDate: string | undefined = base.match(this.GRADE_WARNING_DATE_FORMAT)?.[0];

            finalText = "Important : Les <b>vraies</b> moyennes et classements ne seront visibles qu'à partir du "
                + (semesterEndDate ?? "")
                + ".</br>&emsp;&emsp;"
                + "<b>Tout ce qui est produit par l'extension est une estimation et n'a aucune réelle valeur officielle.</b>";
        }

        if (finalText && warningDiv) {
            try {
                ViewParser.GetChild(warningDiv, this.GRADE_WARNING_PATH).innerHTML = finalText;
            } catch {
                // Ignore si la hiérarchie du bloc remarque diffère légèrement
            }
        }
    }

    public DisplayGrades(semester: Semestre): void {
        if (!ViewParser.Instance.AreGradesShown) {
            MainPageGradeView.AddGradeResultsToPage(semester);
        }
    }

    public UpdateGrades(semester: Semestre): void {
        if (!ViewParser.Instance.AreGradesShown) {
            MainPageGradeView.UpdateGradeResultsOnPage(semester);
        }
    }
}
