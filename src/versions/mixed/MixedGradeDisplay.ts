import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";
import {Semestre} from "../../core/model/elements/Semestre";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {IGradeCalculationStrategy} from "../../core/model/strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../../core/model/strategies/OriginCalculationStrategy";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";

/**
 * Affichage des résultats pour la version Mixed avec sélecteur de mode intégré
 */
export class MixedGradeDisplay extends MainPageGradeDisplay {
    private readonly CONTAINER_ID = "oge-mixed-controls";
    private readonly onStrategyChange: (strategy: IGradeCalculationStrategy) => void;
    private currentStrategyId: string = "fixed";

    public constructor(onStrategyChange: (strategy: IGradeCalculationStrategy) => void, initialStrategyId: string = "fixed") {
        super();
        this.onStrategyChange = onStrategyChange;
        this.currentStrategyId = initialStrategyId;
    }

    public override DisplayGrades(semester: Semestre): void {
        super.DisplayGrades(semester);
        this.renderControlBar(semester);
    }

    public override UpdateGrades(semester: Semestre): void {
        super.UpdateGrades(semester);
        this.renderControlBar(semester);
    }

    public SetActiveStrategy(id: string): void {
        this.currentStrategyId = id;
    }

    private renderControlBar(semester: Semestre): void {
        let container = document.getElementById(this.CONTAINER_ID);
        const avg = semester.Average;
        const color = !isNaN(avg) ? DOMElementBuilder.GetColor(avg) : "Black";

        const isOrigin = this.currentStrategyId === "origin";
        const modeTitle = isOrigin ? "Modèle Origine (Classique)" : "Modèle Corrigé (BUT Officiel)";
        const modeDesc = isOrigin
            ? "Moyenne calculée directement sur l'ensemble des ressources (non pondérée par pôle)"
            : "Moyenne officielle pondérée selon les coefficients de Pôles BUT (Ressources + SAÉ)";

        const html = `
            <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px;">
                <!-- Informations Moyenne -->
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div style="font-size: 24px;">⚖️</div>
                    <div>
                        <div style="font-size: 15px; font-weight: bold; color: #0f172a;">
                            Moyenne Générale Estimée : 
                            <span style="font-size: 16px; padding: 3px 10px; border-radius: 6px; border: 1px solid black;" class="${color}">
                                ${!isNaN(avg) ? avg.toFixed(2) : "N/A"} / 20
                            </span>
                        </div>
                        <div style="font-size: 12px; color: #64748b; margin-top: 2px;">
                            ${modeTitle} : <span style="color: #475569;">${modeDesc}</span>
                        </div>
                    </div>
                </div>

                <!-- Boutons Sélecteurs de Mode -->
                <div style="display: flex; align-items: center; gap: 6px; background: #f1f5f9; padding: 4px; border-radius: 10px; border: 1px solid #e2e8f0;">
                    <button id="oge-btn-mode-origin" style="
                        padding: 7px 14px;
                        border-radius: 7px;
                        border: none;
                        cursor: pointer;
                        font-size: 12px;
                        font-weight: 600;
                        transition: all 0.2s ease;
                        background: ${isOrigin ? "#ffffff" : "transparent"};
                        color: ${isOrigin ? "#0284c7" : "#64748b"};
                        box-shadow: ${isOrigin ? "0 1px 3px rgba(0,0,0,0.1)" : "none"};
                    ">
                        🏛️ Origine
                    </button>
                    <button id="oge-btn-mode-fixed" style="
                        padding: 7px 14px;
                        border-radius: 7px;
                        border: none;
                        cursor: pointer;
                        font-size: 12px;
                        font-weight: 600;
                        transition: all 0.2s ease;
                        background: ${!isOrigin ? "#ffffff" : "transparent"};
                        color: ${!isOrigin ? "#059669" : "#64748b"};
                        box-shadow: ${!isOrigin ? "0 1px 3px rgba(0,0,0,0.1)" : "none"};
                    ">
                        🎯 Corrigé (BUT)
                    </button>
                </div>
            </div>
        `;

        if (!container) {
            container = document.createElement("div");
            container.id = this.CONTAINER_ID;
            container.style.margin = "15px 0";
            container.style.padding = "14px 18px";
            container.style.background = "#ffffff";
            container.style.borderRadius = "10px";
            container.style.boxShadow = "0 3px 12px rgba(0,0,0,0.06)";
            container.style.border = "1px solid #e2e8f0";
            container.style.fontFamily = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

            const firstTable = document.querySelector("table");
            if (firstTable && firstTable.parentNode) {
                firstTable.parentNode.insertBefore(container, firstTable);
            }
        }

        container.innerHTML = html;

        // Attachement des écouteurs de clics
        const btnOrigin = document.getElementById("oge-btn-mode-origin");
        const btnFixed = document.getElementById("oge-btn-mode-fixed");

        if (btnOrigin) {
            btnOrigin.onclick = () => {
                if (this.currentStrategyId !== "origin") {
                    this.currentStrategyId = "origin";
                    localStorage.setItem("oge_calculation_mode", "origin");
                    this.onStrategyChange(new OriginCalculationStrategy());
                }
            };
        }

        if (btnFixed) {
            btnFixed.onclick = () => {
                if (this.currentStrategyId !== "fixed") {
                    this.currentStrategyId = "fixed";
                    localStorage.setItem("oge_calculation_mode", "fixed");
                    this.onStrategyChange(new FixedCalculationStrategy());
                }
            };
        }
    }
}
