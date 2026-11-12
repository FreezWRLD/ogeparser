import {Semestre} from "../../core/model/elements/Semestre";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {IGradeCalculationStrategy} from "../../core/model/strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../../core/model/strategies/OriginCalculationStrategy";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";

/**
 * Dashboard latéral moderne et interactif pour la version Max
 */
export class MaxDashboard {
    private readonly ROOT_ID = "oge-max-root";
    private semester: Semestre;
    private readonly onStrategyChange: (strategy: IGradeCalculationStrategy) => void;
    private currentStrategyId: string = "fixed";
    private isOpen: boolean = false;
    private activeTab: "overview" | "simulator" = "overview";

    // Variables du simulateur
    private simUeIndex: number = 0;
    private simTargetGrade: number = 12;
    private simTargetPole: "sae" | "cc" = "sae";

    public constructor(
        semester: Semestre,
        onStrategyChange: (strategy: IGradeCalculationStrategy) => void,
        initialStrategyId: string = "fixed"
    ) {
        this.semester = semester;
        this.onStrategyChange = onStrategyChange;
        this.currentStrategyId = initialStrategyId;
        this.init();
    }

    public Update(semester: Semestre): void {
        this.semester = semester;
        this.render();
    }

    public SetStrategy(id: string): void {
        this.currentStrategyId = id;
        this.render();
    }

    private init(): void {
        let root = document.getElementById(this.ROOT_ID);
        if (!root) {
            root = document.createElement("div");
            root.id = this.ROOT_ID;
            document.body.appendChild(root);
        }
        this.render();
    }

    private toggle(): void {
        this.isOpen = !this.isOpen;
        this.render();
    }

    private render(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const avg = this.semester.Average;
        const avgDisplay = !isNaN(avg) ? avg.toFixed(2) : "N/A";
        const color = !isNaN(avg) ? DOMElementBuilder.GetColor(avg) : "Black";
        const isOrigin = this.currentStrategyId === "origin";

        const validCount = this.semester.UEList.filter(u => !isNaN(u.Average) && u.Average >= 10).length;
        const totalUE = this.semester.UEList.length;
        const statusText = this.semester.AreAllUEsValidated
            ? "Semestre Validé 🎉"
            : (this.semester.IsSemesterPassable ? "Compensable (Moyenne ≥ 10, UE ≥ 8)" : "Non Validé (UE < 8 ou Moyenne < 10)");

        const statusBg = this.semester.AreAllUEsValidated
            ? "#dcfce7; color: #15803d; border-color: #86efac;"
            : (this.semester.IsSemesterPassable ? "#ffedd5; color: #c2410c; border-color: #fed7aa;" : "#fee2e2; color: #b91c1c; border-color: #fca5a5;");

        // Simulation computation
        const selectedUE = this.semester.UEList[this.simUeIndex];
        let simUEAvg = selectedUE ? selectedUE.Average : NaN;
        let simDiff = 0;
        if (selectedUE) {
            const cc = this.simTargetPole === "cc" ? this.simTargetGrade : selectedUE.GlobalCCAverage;
            const sae = this.simTargetPole === "sae" ? this.simTargetGrade : selectedUE.GlobalSAEAverage;
            const coeffCC = selectedUE.Details.PoleCCCoeff ?? 60;
            const coeffSAE = selectedUE.Details.PoleSAECoeff ?? 40;

            const newUEAvg = (cc * coeffCC + sae * coeffSAE) / (coeffCC + coeffSAE);
            simDiff = !isNaN(selectedUE.Average) ? (newUEAvg - selectedUE.Average) : 0;
            simUEAvg = newUEAvg;
        }

        root.innerHTML = `
            <!-- Bouton flottant déclencheur -->
            <button id="oge-max-launcher" style="
                position: fixed;
                bottom: 24px;
                right: 24px;
                z-index: 99999;
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 10px 18px;
                background: linear-gradient(135deg, #2563eb, #1d4ed8);
                color: #ffffff;
                border: none;
                border-radius: 9999px;
                box-shadow: 0 8px 24px rgba(37, 99, 235, 0.35);
                cursor: pointer;
                font-family: system-ui, -apple-system, sans-serif;
                font-size: 14px;
                font-weight: 600;
                transition: transform 0.2s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.2s ease;
            ">
                <span style="font-size: 18px;">⚡</span>
                <span>OGE Max</span>
                <span style="
                    background: #ffffff;
                    color: #1e40af;
                    padding: 2px 8px;
                    border-radius: 9999px;
                    font-size: 12px;
                    font-weight: 700;
                ">${avgDisplay}</span>
            </button>

            <!-- Volet latéral Dashboard (Slide-Over) -->
            <div id="oge-max-panel" style="
                position: fixed;
                top: 0;
                right: 0;
                bottom: 0;
                width: 440px;
                max-width: 92vw;
                height: 100vh;
                background: rgba(255, 255, 255, 0.96);
                backdrop-filter: blur(20px);
                border-left: 1px solid rgba(226, 232, 240, 0.9);
                box-shadow: -10px 0 40px rgba(0, 0, 0, 0.15);
                z-index: 100000;
                transform: ${this.isOpen ? "translateX(0)" : "translateX(105%)"};
                transition: transform 0.32s cubic-bezier(0.16, 1, 0.3, 1);
                display: flex;
                flex-direction: column;
                font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                color: #0f172a;
            ">
                <!-- En-tête -->
                <div style="padding: 18px 22px; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; background: #ffffff;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-size: 24px;">📊</span>
                        <div>
                            <div style="font-weight: 800; font-size: 16px; color: #0f172a; display: flex; align-items: center; gap: 6px;">
                                OGE Parser Max
                                <span style="font-size: 10px; font-weight: 700; background: #e0e7ff; color: #3730a3; padding: 2px 6px; border-radius: 4px;">PRO v6.0</span>
                            </div>
                            <div style="font-size: 11px; color: #64748b;">Tableau de bord académique interactif</div>
                        </div>
                    </div>
                    <button id="oge-max-close" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #64748b; padding: 4px 8px; border-radius: 6px;">✕</button>
                </div>

                <!-- Sélecteur de Mode -->
                <div style="padding: 12px 22px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; display: flex; align-items: center; justify-content: space-between;">
                    <span style="font-size: 12px; font-weight: 600; color: #475569;">Mode de calcul :</span>
                    <div style="display: flex; gap: 4px; background: #e2e8f0; padding: 3px; border-radius: 8px;">
                        <button id="oge-max-mode-origin" style="
                            padding: 5px 12px;
                            border-radius: 6px;
                            border: none;
                            cursor: pointer;
                            font-size: 11px;
                            font-weight: 700;
                            background: ${isOrigin ? "#ffffff" : "transparent"};
                            color: ${isOrigin ? "#0284c7" : "#64748b"};
                            box-shadow: ${isOrigin ? "0 1px 3px rgba(0,0,0,0.1)" : "none"};
                        ">🏛️ Origine</button>
                        <button id="oge-max-mode-fixed" style="
                            padding: 5px 12px;
                            border-radius: 6px;
                            border: none;
                            cursor: pointer;
                            font-size: 11px;
                            font-weight: 700;
                            background: ${!isOrigin ? "#ffffff" : "transparent"};
                            color: ${!isOrigin ? "#059669" : "#64748b"};
                            box-shadow: ${!isOrigin ? "0 1px 3px rgba(0,0,0,0.1)" : "none"};
                        ">🎯 Corrigé (BUT)</button>
                    </div>
                </div>

                <!-- Onglets Navigation -->
                <div style="display: flex; border-bottom: 1px solid #e2e8f0; background: #ffffff;">
                    <button id="oge-max-tab-overview" style="
                        flex: 1;
                        padding: 12px;
                        border: none;
                        background: none;
                        cursor: pointer;
                        font-size: 13px;
                        font-weight: 600;
                        color: ${this.activeTab === "overview" ? "#2563eb" : "#64748b"};
                        border-bottom: 2px solid ${this.activeTab === "overview" ? "#2563eb" : "transparent"};
                    ">📈 Vue d'ensemble</button>
                    <button id="oge-max-tab-simulator" style="
                        flex: 1;
                        padding: 12px;
                        border: none;
                        background: none;
                        cursor: pointer;
                        font-size: 13px;
                        font-weight: 600;
                        color: ${this.activeTab === "simulator" ? "#2563eb" : "#64748b"};
                        border-bottom: 2px solid ${this.activeTab === "simulator" ? "#2563eb" : "transparent"};
                    ">🎯 Simulateur de Notes</button>
                </div>

                <!-- Corps du Dashboard -->
                <div style="flex: 1; overflow-y: auto; padding: 20px;">
                    ${this.activeTab === "overview" ? this.renderOverviewTab(avgDisplay, color, statusText, statusBg, validCount, totalUE) : this.renderSimulatorTab(selectedUE, simUEAvg, simDiff)}
                </div>

                <!-- Pied de page -->
                <div style="padding: 14px 22px; border-top: 1px solid #e2e8f0; background: #f8fafc; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #64748b;">
                    <button id="oge-max-copy" style="background: #ffffff; border: 1px solid #cbd5e1; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 11px; font-weight: 600; color: #1e293b;">
                        📋 Copier la synthèse
                    </button>
                    <span>OGE Parser v6.0 Max</span>
                </div>
            </div>
        `;

        this.bindEvents();
    }

    private renderOverviewTab(avgDisplay: string, color: string, statusText: string, statusBg: string, validCount: number, totalUE: number): string {
        return `
            <!-- Carte Héro Moyenne Générale -->
            <div style="background: #ffffff; border-radius: 12px; padding: 20px; border: 1px solid #e2e8f0; box-shadow: 0 4px 16px rgba(0,0,0,0.04); margin-bottom: 20px;">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <div>
                        <div style="font-size: 12px; font-weight: 600; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px;">Moyenne Générale Estimée</div>
                        <div style="font-size: 34px; font-weight: 900; margin: 4px 0; color: #0f172a; display: flex; align-items: baseline; gap: 4px;">
                            <span class="${color}" style="padding: 2px 10px; border-radius: 8px; border: 1px solid black;">${avgDisplay}</span>
                            <span style="font-size: 16px; color: #64748b; font-weight: 600;">/ 20</span>
                        </div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 11px; color: #64748b; font-weight: 600;">UEs Validées</div>
                        <div style="font-size: 18px; font-weight: 800; color: #0f172a;">${validCount} / ${totalUE}</div>
                    </div>
                </div>

                <div style="margin-top: 12px; padding: 8px 12px; border-radius: 8px; border: 1px solid; font-size: 12px; font-weight: 700; ${statusBg}">
                    ${statusText}
                </div>
            </div>

            <!-- Liste des Unités d'Enseignement -->
            <div style="font-size: 13px; font-weight: 700; color: #334155; margin-bottom: 12px; display: flex; justify-content: space-between;">
                <span>DÉTAIL PAR UNITÉ D'ENSEIGNEMENT</span>
                <span style="font-size: 11px; color: #64748b;">${totalUE} UEs</span>
            </div>

            <div style="display: flex; flex-direction: column; gap: 12px;">
                ${this.semester.UEList.map((ue, idx) => {
                    const uAvg = ue.Average;
                    const uColor = DOMElementBuilder.GetColor(uAvg);
                    const ccAvg = ue.GlobalCCAverage;
                    const saeAvg = ue.GlobalSAEAverage;
                    const pct = !isNaN(uAvg) ? Math.min(100, Math.max(0, (uAvg / 20) * 100)) : 0;

                    return `
                        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; box-shadow: 0 2px 6px rgba(0,0,0,0.02);">
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                                <div style="font-size: 13px; font-weight: 700; color: #1e293b; max-width: 280px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                                    ${ue.Name || `UE ${idx + 1}`}
                                </div>
                                <div class="${uColor}" style="font-size: 13px; font-weight: 800; padding: 2px 8px; border-radius: 5px; border: 1px solid black;">
                                    ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}
                                </div>
                            </div>

                            <!-- Barre de progression -->
                            <div style="height: 6px; background: #e2e8f0; border-radius: 9999px; overflow: hidden; margin: 8px 0;">
                                <div style="height: 100%; width: ${pct}%; background: ${uAvg >= 10 ? '#10b981' : (uAvg >= 8 ? '#f59e0b' : '#ef4444')}; border-radius: 9999px;"></div>
                            </div>

                            <!-- Détail Pôle Ressources & SAÉ -->
                            <div style="display: flex; justify-content: space-between; font-size: 11px; color: #64748b; margin-top: 6px;">
                                <span>Pôle CC : <b style="color: #334155;">${!isNaN(ccAvg) ? ccAvg.toFixed(2) : "N/A"}</b> (coeff ${ue.Details.PoleCCCoeff ?? 60})</span>
                                <span>Pôle SAÉ : <b style="color: #334155;">${!isNaN(saeAvg) ? saeAvg.toFixed(2) : "N/A"}</b> (coeff ${ue.Details.PoleSAECoeff ?? 40})</span>
                            </div>
                        </div>
                    `;
                }).join("")}
            </div>
        `;
    }

    private renderSimulatorTab(selectedUE: any, simUEAvg: number, simDiff: number): string {
        return `
            <div style="background: #ffffff; border-radius: 12px; padding: 18px; border: 1px solid #e2e8f0; box-shadow: 0 4px 16px rgba(0,0,0,0.04); margin-bottom: 20px;">
                <div style="font-size: 14px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">🎯 Simulateur d'impact de note</div>
                <div style="font-size: 12px; color: #64748b; margin-bottom: 16px;">
                    Testez une note future pour voir son impact instantané sur l'UE et la moyenne générale.
                </div>

                <!-- Choix de l'UE -->
                <div style="margin-bottom: 14px;">
                    <label style="font-size: 12px; font-weight: 600; color: #334155; display: block; margin-bottom: 4px;">Choisir une UE :</label>
                    <select id="oge-sim-ue-select" style="width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 12px; font-weight: 600;">
                        ${this.semester.UEList.map((ue, idx) => `
                            <option value="${idx}" ${idx === this.simUeIndex ? "selected" : ""}>${ue.Name || `UE ${idx + 1}`}</option>
                        `).join("")}
                    </select>
                </div>

                <!-- Choix du Pôle -->
                <div style="margin-bottom: 14px;">
                    <label style="font-size: 12px; font-weight: 600; color: #334155; display: block; margin-bottom: 4px;">Pôle à simuler :</label>
                    <div style="display: flex; gap: 8px;">
                        <button id="oge-sim-pole-sae" style="
                            flex: 1; padding: 8px; border-radius: 6px; border: 1px solid #cbd5e1;
                            background: ${this.simTargetPole === "sae" ? "#2563eb" : "#ffffff"};
                            color: ${this.simTargetPole === "sae" ? "#ffffff" : "#334155"};
                            font-size: 12px; font-weight: 600; cursor: pointer;
                        ">Pôle SAÉ</button>
                        <button id="oge-sim-pole-cc" style="
                            flex: 1; padding: 8px; border-radius: 6px; border: 1px solid #cbd5e1;
                            background: ${this.simTargetPole === "cc" ? "#2563eb" : "#ffffff"};
                            color: ${this.simTargetPole === "cc" ? "#ffffff" : "#334155"};
                            font-size: 12px; font-weight: 600; cursor: pointer;
                        ">Pôle Ressources (CC)</button>
                    </div>
                </div>

                <!-- Curseur de note -->
                <div style="margin-bottom: 16px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <label style="font-size: 12px; font-weight: 600; color: #334155;">Note projetée :</label>
                        <span id="oge-sim-grade-val" style="font-size: 16px; font-weight: 800; color: #2563eb;">${this.simTargetGrade.toFixed(1)} / 20</span>
                    </div>
                    <input type="range" id="oge-sim-grade-slider" min="0" max="20" step="0.25" value="${this.simTargetGrade}" style="width: 100%; cursor: pointer;">
                </div>

                <!-- Résultat simulation -->
                <div style="background: #f8fafc; border-radius: 8px; padding: 14px; border: 1px solid #e2e8f0;">
                    <div style="font-size: 12px; color: #64748b; margin-bottom: 4px;">Nouvelle moyenne estimée pour cette UE :</div>
                    <div style="display: flex; align-items: baseline; gap: 8px;">
                        <span style="font-size: 24px; font-weight: 900; color: #0f172a;">${!isNaN(simUEAvg) ? simUEAvg.toFixed(2) : "N/A"} / 20</span>
                        <span style="font-size: 13px; font-weight: 700; color: ${simDiff >= 0 ? '#10b981' : '#ef4444'};">
                            ${simDiff >= 0 ? `+${simDiff.toFixed(2)}` : simDiff.toFixed(2)}
                        </span>
                    </div>
                </div>
            </div>
        `;
    }

    private bindEvents(): void {
        const launcher = document.getElementById("oge-max-launcher");
        if (launcher) launcher.onclick = () => this.toggle();

        const closeBtn = document.getElementById("oge-max-close");
        if (closeBtn) closeBtn.onclick = () => this.toggle();

        const modeOrigin = document.getElementById("oge-max-mode-origin");
        if (modeOrigin) {
            modeOrigin.onclick = () => {
                if (this.currentStrategyId !== "origin") {
                    this.currentStrategyId = "origin";
                    localStorage.setItem("oge_calculation_mode", "origin");
                    this.onStrategyChange(new OriginCalculationStrategy());
                }
            };
        }

        const modeFixed = document.getElementById("oge-max-mode-fixed");
        if (modeFixed) {
            modeFixed.onclick = () => {
                if (this.currentStrategyId !== "fixed") {
                    this.currentStrategyId = "fixed";
                    localStorage.setItem("oge_calculation_mode", "fixed");
                    this.onStrategyChange(new FixedCalculationStrategy());
                }
            };
        }

        const tabOverview = document.getElementById("oge-max-tab-overview");
        if (tabOverview) {
            tabOverview.onclick = () => {
                this.activeTab = "overview";
                this.render();
            };
        }

        const tabSimulator = document.getElementById("oge-max-tab-simulator");
        if (tabSimulator) {
            tabSimulator.onclick = () => {
                this.activeTab = "simulator";
                this.render();
            };
        }

        const simSelect = document.getElementById("oge-sim-ue-select") as HTMLSelectElement;
        if (simSelect) {
            simSelect.onchange = () => {
                this.simUeIndex = parseInt(simSelect.value, 10);
                this.render();
            };
        }

        const poleSae = document.getElementById("oge-sim-pole-sae");
        if (poleSae) {
            poleSae.onclick = () => {
                this.simTargetPole = "sae";
                this.render();
            };
        }

        const poleCC = document.getElementById("oge-sim-pole-cc");
        if (poleCC) {
            poleCC.onclick = () => {
                this.simTargetPole = "cc";
                this.render();
            };
        }

        const slider = document.getElementById("oge-sim-grade-slider") as HTMLInputElement;
        if (slider) {
            slider.oninput = () => {
                this.simTargetGrade = parseFloat(slider.value);
                const valEl = document.getElementById("oge-sim-grade-val");
                if (valEl) valEl.textContent = `${this.simTargetGrade.toFixed(1)} / 20`;
                this.render();
            };
        }

        const copyBtn = document.getElementById("oge-max-copy");
        if (copyBtn) {
            copyBtn.onclick = () => {
                const text = this.generateSummaryText();
                navigator.clipboard.writeText(text).then(() => {
                    copyBtn.textContent = "✅ Synthèse copiée !";
                    setTimeout(() => { copyBtn.textContent = "📋 Copier la synthèse"; }, 2000);
                });
            };
        }
    }

    private generateSummaryText(): string {
        const avg = this.semester.Average;
        let summary = `🎓 Bilan Semestre OGE Parser Max\n`;
        summary += `Moyenne générale estimée : ${!isNaN(avg) ? avg.toFixed(2) : "N/A"}/20\n\n`;
        this.semester.UEList.forEach((ue, i) => {
            summary += `- ${ue.Name || `UE ${i+1}`} : ${!isNaN(ue.Average) ? ue.Average.toFixed(2) : "N/A"}/20 (CC: ${!isNaN(ue.GlobalCCAverage) ? ue.GlobalCCAverage.toFixed(2) : "N/A"}, SAÉ: ${!isNaN(ue.GlobalSAEAverage) ? ue.GlobalSAEAverage.toFixed(2) : "N/A"})\n`;
        });
        return summary;
    }
}
