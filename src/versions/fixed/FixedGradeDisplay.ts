import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";
import {Semestre} from "../../core/model/elements/Semestre";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";

/**
 * Affichage des résultats pour la version Fixed avec bandeau de Moyenne Générale
 */
export class FixedGradeDisplay extends MainPageGradeDisplay {
    private readonly BANNER_ID = "oge-fixed-semester-summary";

    public override DisplayGrades(semester: Semestre): void {
        super.DisplayGrades(semester);
        this.renderSemesterSummary(semester);
    }

    public override UpdateGrades(semester: Semestre): void {
        super.UpdateGrades(semester);
        this.renderSemesterSummary(semester);
    }

    private renderSemesterSummary(semester: Semestre): void {
        let banner = document.getElementById(this.BANNER_ID);
        const avg = semester.Average;
        if (isNaN(avg)) return;

        const color = DOMElementBuilder.GetColor(avg);
        const statusText = semester.AreAllUEsValidated
            ? "Semestre Validé (toutes les UE ≥ 10)"
            : (semester.IsSemesterPassable ? "Semestre Compensable (Moyenne ≥ 10, aucune UE < 8)" : "Semestre Non Validé");

        const html = `
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px;">
                <div style="display: flex; align-items: center; gap: 12px;">
                    <span style="font-size: 20px;">🎓</span>
                    <div>
                        <div style="font-size: 14px; font-weight: bold; color: #1e293b;">
                            Moyenne Générale Estimée (Modèle Corrigé BUT) : 
                            <span style="font-size: 16px; padding: 2px 8px; border-radius: 4px; border: 1px solid black;" class="${color}">${avg.toFixed(2)} / 20</span>
                        </div>
                        <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
                            Calcul officiel pondéré par Pôles (Ressources + SAÉ)
                        </div>
                    </div>
                </div>
                <div style="font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 9999px; background: rgba(0,0,0,0.05); border: 1px solid #cbd5e1;">
                    ${statusText}
                </div>
            </div>
        `;

        if (!banner) {
            banner = document.createElement("div");
            banner.id = this.BANNER_ID;
            banner.style.margin = "15px 0";
            banner.style.padding = "12px 16px";
            banner.style.background = "#ffffff";
            banner.style.borderRadius = "8px";
            banner.style.boxShadow = "0 2px 8px rgba(0,0,0,0.08)";
            banner.style.border = "1px solid #e2e8f0";
            banner.style.fontFamily = "system-ui, -apple-system, sans-serif";

            // Insertion avant la première table
            const firstTable = document.querySelector("table");
            if (firstTable && firstTable.parentNode) {
                firstTable.parentNode.insertBefore(banner, firstTable);
            }
        }

        banner.innerHTML = html;
    }
}
