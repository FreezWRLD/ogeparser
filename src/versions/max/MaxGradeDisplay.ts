import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";
import {Semestre} from "../../core/model/elements/Semestre";
import {MaxDashboard} from "./MaxDashboard";

/**
 * Affichage des résultats pour la version Max :
 * Intègre le Dashboard Apple directement dans la page OGE
 * (Sans popup séparée, sans bannière superflue).
 *
 * Hérite directement de `MainPageGradeDisplay` et consomme le modèle `Semestre` issus de la
 * rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`, Chrome Web Store ID:
 * pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
export class MaxGradeDisplay extends MainPageGradeDisplay {
    private dashboard: MaxDashboard | null = null;

    public constructor() {
        super();
    }

    public override DisplayGrades(semester: Semestre): void {
        super.DisplayGrades(semester);

        if (!this.dashboard) {
            this.dashboard = new MaxDashboard(semester);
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
