/**
 * Extension d'affichage Max : hérite de `MainPageGradeDisplay` (issu d'OGE Parser v5.7
 * créé par Helix / `helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * pour conserver l'injection des moyennes officielles dans le tableau OGE d'origine et y ajouter
 * le tableau de bord Max (`MaxDashboard`) — voir README.md (art. L122-6-1 CPI).
 */
import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";
import {Semestre} from "../../core/model/elements/Semestre";
import {DependancesDashboardMax, MaxDashboard} from "./MaxDashboard";

/**
 * Afficheur de la version Max : délègue l'injection sur le tableau OGE d'origine à
 * `MainPageGradeDisplay` puis monte ou rafraîchit le tableau de bord `MaxDashboard`.
 */
export class MaxGradeDisplay extends MainPageGradeDisplay {
    private readonly dependances: DependancesDashboardMax;
    private dashboard: MaxDashboard | null = null;

    /**
     * Crée l'afficheur Max avec les dépendances injectées depuis la racine de composition.
     *
     * @param dependances Dépendances partagées (stratégie, évaluateur, store, shell, préférences).
     */
    public constructor(dependances: DependancesDashboardMax) {
        super();
        this.dependances = dependances;
    }

    /**
     * Injecte les notes calculées sur le tableau natif puis met à jour le tableau de bord Max.
     */
    public override DisplayGrades(semester: Semestre): void {
        super.DisplayGrades(semester);
        if (!this.dashboard) {
            this.dashboard = new MaxDashboard(semester, this.dependances);
        } else {
            this.dashboard.Update(semester);
        }
    }
}
