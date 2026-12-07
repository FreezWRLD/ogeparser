import {Semestre} from "../../core/model/elements/Semestre";
import {UE} from "../../core/model/elements/UE";
import {Section} from "../../core/model/elements/Section";
import {Note} from "../../core/model/elements/Note";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {GradeParser} from "../../core/model/parsing/GradeParser";

export interface NoteItem {
    id: string;
    ueIndex: number;
    pole: "ressources" | "sae";
    resourceName: string;
    sectionName: string;
    grade: number;
    coefficient: number;
    isCustom?: boolean;
}

export type ViewMode = "max" | "raw";

/**
 * Dashboard Max v6.0 - Calque pleine page au-dessus de tout
 * avec sélecteur dans le header et liste verticale de notes ordonnées selon OGE.
 */
export class MaxDashboard {
    private readonly ROOT_ID = "oge-max-root";
    private readonly HEADER_SELECTOR_ID = "oge-header-view-selector";
    private semester: Semestre;
    private readonly strategy: FixedCalculationStrategy;

    // Mode d'affichage actif : 'max' (Tableau Max) ou 'raw' (Tableau Brut)
    private currentViewMode: ViewMode = "max";

    // État d'affichage
    private expandedUEIndex: number | null = null;
    private activeAddNotePole: { ueIndex: number; pole: "ressources" | "sae" } | null = null;

    // Simulation granulaire par note
    private disabledNoteIds: Set<string> = new Set<string>();
    private customNotes: NoteItem[] = [];
    private customNoteCounter: number = 0;

    public constructor(semester: Semestre) {
        this.semester = semester;
        this.strategy = new FixedCalculationStrategy();

        // Récupère la préférence enregistrée (par défaut 'max')
        if (typeof localStorage !== "undefined") {
            const saved = localStorage.getItem("oge_selected_view");
            if (saved === "raw" || saved === "max") {
                this.currentViewMode = saved;
            }
        }

        this.init();
    }

    public Update(semester: Semestre): void {
        this.semester = semester;
        this.render();
        this.applyViewMode(this.currentViewMode);
    }

    private init(): void {
        let root = document.getElementById(this.ROOT_ID);
        if (!root) {
            root = document.createElement("div");
            root.id = this.ROOT_ID;

            // Insère directement dans document.body comme calque supérieur
            document.body.appendChild(root);
        }

        // Calcule la hauteur du header pour positionner le calque juste en dessous
        this.adjustTopPosition();

        // Injection du sélecteur directement dans le header bleu OGE
        this.injectHeaderSelector();

        // Rendu du contenu Max
        this.render();

        // Application du mode actif
        this.applyViewMode(this.currentViewMode);
    }

    private adjustTopPosition(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const headerEl = this.findHeaderContainer();
        const headerHeight = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 52;
        if (headerHeight > 0) {
            root.style.top = `${headerHeight}px`;
            root.style.height = `calc(100vh - ${headerHeight}px)`;
        }
    }

    /**
     * Injecte le sélecteur dans le header de la page
     */
    private injectHeaderSelector(): void {
        let selector = document.getElementById(this.HEADER_SELECTOR_ID);
        if (!selector) {
            selector = document.createElement("div");
            selector.id = this.HEADER_SELECTOR_ID;
            selector.className = "oge-header-view-selector";

            const headerEl = this.findHeaderContainer();
            if (headerEl) {
                // S'assure que le header reste au-dessus du calque
                headerEl.style.zIndex = "100000";
                if (window.getComputedStyle(headerEl).position === "static") {
                    headerEl.style.position = "relative";
                }

                // Place le sélecteur avant le bouton power/déconnexion s'il existe
                const powerBtn = headerEl.querySelector('[id*="deconnexion"], [id*="logout"], [class*="power"], [class*="logout"], button:last-child');
                if (powerBtn && powerBtn.parentNode === headerEl) {
                    headerEl.insertBefore(selector, powerBtn);
                } else {
                    headerEl.appendChild(selector);
                }
            } else {
                selector.style.position = "fixed";
                selector.style.top = "10px";
                selector.style.right = "70px";
                document.body.appendChild(selector);
            }
        }

        this.updateHeaderSelectorDOM(selector);
    }

    private updateHeaderSelectorDOM(selector: HTMLElement): void {
        const isMax = this.currentViewMode === "max";
        selector.innerHTML = `
            <button id="oge-view-btn-max" class="oge-header-view-btn ${isMax ? "is-active" : ""}" type="button">
                <span>⚡</span>
                <span>Tableau Max</span>
            </button>
            <button id="oge-view-btn-raw" class="oge-header-view-btn ${!isMax ? "is-active" : ""}" type="button">
                <span>📄</span>
                <span>Tableau Brut</span>
            </button>
        `;

        const btnMax = selector.querySelector("#oge-view-btn-max") as HTMLElement;
        const btnRaw = selector.querySelector("#oge-view-btn-raw") as HTMLElement;

        if (btnMax) btnMax.onclick = () => this.applyViewMode("max");
        if (btnRaw) btnRaw.onclick = () => this.applyViewMode("raw");
    }

    private findHeaderContainer(): HTMLElement | null {
        // 1. Barre bleue contenant le logo IUT
        const logo = document.querySelector('img[src*="logo"], img[src*="iut"], img[alt*="logo"], img[alt*="iut"]');
        if (logo) {
            const bar = logo.closest('.ui-layout-unit-content, .ui-layout-north, header, nav, [id*="header"]') as HTMLElement;
            if (bar) return bar;
            if (logo.parentElement) return logo.parentElement;
        }

        // 2. Sélecteurs PrimeFaces layout standard
        const northUnit = document.querySelector('.ui-layout-north .ui-layout-unit-content, .ui-layout-north') as HTMLElement;
        if (northUnit) return northUnit;

        // 3. Header standard
        const header = document.querySelector('header, nav, [id*="headerBar"], [id*="topBar"]') as HTMLElement;
        if (header) return header;

        return null;
    }

    /**
     * Bascule entre le calque Tableau Max et la page Tableau Brut
     */
    public applyViewMode(mode: ViewMode): void {
        this.currentViewMode = mode;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("oge_selected_view", mode);
        }

        const isMax = mode === "max";
        const root = document.getElementById(this.ROOT_ID);

        // 1. Ajuste le calque
        if (root) {
            root.style.display = isMax ? "block" : "none";
        }

        // 2. Classes d'état sur document.body
        if (isMax) {
            document.body.classList.remove("oge-show-raw-tables");
            document.body.style.overflow = "hidden"; // Scroll fluide interne à Max
        } else {
            document.body.classList.add("oge-show-raw-tables");
            document.body.style.overflow = "";
        }

        // 3. Synchronisation de l'état des boutons du sélecteur
        const selector = document.getElementById(this.HEADER_SELECTOR_ID);
        if (selector) {
            this.updateHeaderSelectorDOM(selector);
        }
    }

    /**
     * Extrait les notes réelles de l'UE dans l'ordre chronologique exact d'ajout sur OGE
     */
    private extractNotesForUE(ueIndex: number, ue: UE): NoteItem[] {
        const notes: NoteItem[] = [];
        const saeCutoff = ue.SAEIndex;

        // Parcours ordonné des ressources et des sections telles qu'affichées dans OGE
        ue.Ressources.forEach((res, resIdx) => {
            const isSAE = resIdx >= saeCutoff;
            const pole: "ressources" | "sae" = isSAE ? "sae" : "ressources";

            let resName = isSAE ? `SAÉ ${resIdx - saeCutoff + 1}` : `R${resIdx + 1}`;
            try {
                const trEl = (GradeParser.Instance as any).GetResources?.(ueIndex)?.[resIdx];
                const labelEl = trEl?.querySelector("td:first-child") || trEl?.cells?.[0];
                if (labelEl && labelEl.textContent) {
                    const text = labelEl.textContent.trim().replace(/\s+/g, " ");
                    if (text) resName = text;
                }
            } catch (_) {}

            const sections = res.SubElements as Section[];
            sections.forEach((sec, secIdx) => {
                let secName = `Éval ${secIdx + 1}`;
                try {
                    const secEl = (GradeParser.Instance as any).GetSections?.(ueIndex, resIdx)?.[secIdx];
                    if (secEl && secEl.textContent) {
                        const raw = secEl.textContent.trim();
                        const bracketIdx = raw.indexOf("[");
                        if (bracketIdx > 0) {
                            secName = raw.slice(0, bracketIdx).trim();
                        }
                    }
                } catch (_) {}

                const noteElements = sec.SubElements as Note[];
                noteElements.forEach((note, noteIdx) => {
                    const id = `ue_${ueIndex}_r_${resIdx}_s_${secIdx}_n_${noteIdx}`;
                    notes.push({
                        id,
                        ueIndex,
                        pole,
                        resourceName: resName,
                        sectionName: secName,
                        grade: note.Average,
                        coefficient: note.Coefficient > 0 ? note.Coefficient : 1.0,
                        isCustom: false
                    });
                });
            });
        });

        // Notes personnalisées ajoutées par l'utilisateur
        const uCustom = this.customNotes.filter(cn => cn.ueIndex === ueIndex);
        return [...notes, ...uCustom];
    }

    /**
     * Calcule la moyenne simulée d'une UE
     */
    private computeUESimulatedAverage(ueIndex: number, ue: UE): number {
        const allNotes = this.extractNotesForUE(ueIndex, ue);
        const hasModifications = allNotes.some(n => this.disabledNoteIds.has(n.id) || n.isCustom);

        if (!hasModifications) {
            return ue.Average;
        }

        const enabledCC = allNotes.filter(n => n.pole === "ressources" && !this.disabledNoteIds.has(n.id));
        const enabledSAE = allNotes.filter(n => n.pole === "sae" && !this.disabledNoteIds.has(n.id));

        const avgCC = this.computeWeightedAverage(enabledCC);
        const avgSAE = this.computeWeightedAverage(enabledSAE);

        const resourceItems = ue.Ressources.map(r => ({
            average: r.Average,
            coefficient: r.Coefficient
        }));

        return this.strategy.calculateUEAverage({
            resources: resourceItems,
            ccAverage: avgCC,
            saeAverage: avgSAE,
            poleCCCoeff: ue.Details.PoleCCCoeff,
            poleSAECoeff: ue.Details.PoleSAECoeff
        });
    }

    private computeWeightedAverage(notes: NoteItem[]): number {
        if (notes.length === 0) return NaN;
        let sum = 0;
        let totalCoeff = 0;
        notes.forEach(n => {
            if (!isNaN(n.grade)) {
                sum += n.grade * n.coefficient;
                totalCoeff += n.coefficient;
            }
        });
        return totalCoeff > 0 ? sum / totalCoeff : NaN;
    }

    private computeGlobalStats(): {
        semesterAvg: number;
        originalAvg: number;
        isSimulated: boolean;
        diffSemester: number;
        ueAverages: number[];
    } {
        const originalAvg = this.semester.Average;
        const ueAverages = this.semester.UEList.map((ue, idx) => this.computeUESimulatedAverage(idx, ue));

        const simItems = this.semester.UEList.map((ue, idx) => ({
            average: ueAverages[idx],
            coefficient: ue.Coefficient
        }));

        const semesterAvg = this.strategy.calculateSemesterAverage(simItems);
        const isSimulated = this.disabledNoteIds.size > 0 || this.customNotes.length > 0;
        const diffSemester = !isNaN(originalAvg) && !isNaN(semesterAvg) ? semesterAvg - originalAvg : 0;

        return {
            semesterAvg,
            originalAvg,
            isSimulated,
            diffSemester,
            ueAverages
        };
    }

    private render(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const stats = this.computeGlobalStats();
        const avg = stats.semesterAvg;
        const avgDisplay = !isNaN(avg) ? avg.toFixed(2) : "N/A";
        const avgColor = !isNaN(avg) ? DOMElementBuilder.GetColor(avg) : "Black";

        const validCount = stats.ueAverages.filter(u => !isNaN(u) && u >= 10).length;
        const totalUE = this.semester.UEList.length;

        const allValidated = validCount === totalUE;
        const isPassable = !isNaN(avg) && avg >= 10 && stats.ueAverages.every(u => isNaN(u) || u >= 8);

        const statusLabel = allValidated
            ? "Semestre Validé 🎉"
            : (isPassable ? "Compensable (Moy ≥ 10, UE ≥ 8)" : "Non Validé (UE < 8 ou Moy < 10)");

        const statusStyle = allValidated
            ? "background: var(--oge-color-valid-bg); color: var(--oge-color-valid); border-color: rgba(16, 185, 129, 0.35);"
            : (isPassable
                ? "background: var(--oge-color-warning-bg); color: var(--oge-color-warning); border-color: rgba(245, 158, 11, 0.35);"
                : "background: var(--oge-color-danger-bg); color: var(--oge-color-danger); border-color: rgba(244, 63, 94, 0.35);");

        root.innerHTML = `
            <div class="oge-dashboard">
                <!-- En-tête -->
                <div class="oge-dashboard-header">
                    <div class="oge-brand-title">
                        <span style="font-size: 18px; filter: drop-shadow(0 0 8px rgba(56,189,248,0.6));">⚡</span>
                        <span>OGE Max</span>
                        <span class="oge-brand-badge">v6.0</span>
                    </div>

                    ${stats.isSimulated ? `
                        <button id="oge-reset-all-sim" class="oge-reset-sim-btn" type="button">
                            ↺ Réinitialiser la simulation
                        </button>
                    ` : ""}
                </div>

                <!-- Corps du Dashboard -->
                <div class="oge-dashboard-body">
                    <!-- Hero Card : Moyenne Générale -->
                    <div class="oge-hero-card">
                        <div class="oge-hero-glow" style="background: ${allValidated ? 'var(--oge-color-valid)' : (isPassable ? 'var(--oge-color-warning)' : 'var(--oge-color-danger)')};"></div>
                        
                        <div class="oge-hero-header">
                            <span class="oge-hero-caption">Moyenne Générale Estimée</span>
                            <span style="font-size: 12px; font-weight: 700; color: var(--oge-text-secondary);">
                                ${validCount} / ${totalUE} UEs validées
                            </span>
                        </div>

                        <div class="oge-hero-numbers">
                            <span class="oge-hero-avg ${avgColor}">${avgDisplay}</span>
                            <span class="oge-hero-scale">/ 20</span>
                            ${stats.isSimulated ? `
                                <span class="oge-hero-sim-badge">
                                    ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)}
                                </span>
                            ` : ""}
                        </div>

                        <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                            <div class="oge-hero-status" style="${statusStyle}">
                                <span style="font-size: 12px;">●</span>
                                <span>${statusLabel}</span>
                            </div>
                        </div>

                        <div class="oge-hero-meta">
                            <span>ECTS potentiels : <b>${this.semester.ECTSValidated} / 30</b></span>
                            <span>Calcul : <b>Ressources (60%) + SAÉ (40%)</b></span>
                        </div>
                    </div>

                    <!-- Liste des UEs -->
                    <div class="oge-ue-list">
                        ${this.semester.UEList.map((ue, idx) => {
                            const isExpanded = this.expandedUEIndex === idx;
                            const uAvg = stats.ueAverages[idx];
                            const uColor = !isNaN(uAvg) ? DOMElementBuilder.GetColor(uAvg) : "Black";
                            const ccAvg = ue.GlobalCCAverage;
                            const saeAvg = ue.GlobalSAEAverage;
                            const pct = !isNaN(uAvg) ? Math.min(100, Math.max(0, (uAvg / 20) * 100)) : 0;
                            const fillColor = uAvg >= 10 ? 'var(--oge-color-valid)' : (uAvg >= 8 ? 'var(--oge-color-warning)' : 'var(--oge-color-danger)');

                            return `
                                <div class="oge-ue-card ${isExpanded ? "is-expanded" : ""}" data-ue-index="${idx}">
                                    <div class="oge-ue-header" data-action="toggle-ue" data-ue-index="${idx}">
                                        <div class="oge-ue-title-group">
                                            <div class="oge-ue-name" title="${ue.Name || `UE ${idx + 1}`}">
                                                ${ue.Name || `UE ${idx + 1}`}
                                            </div>
                                            <div class="oge-ue-subtext">
                                                <span>Ressources : <b>${!isNaN(ccAvg) ? ccAvg.toFixed(2) : "N/A"}</b></span>
                                                <span>SAÉ : <b>${!isNaN(saeAvg) ? saeAvg.toFixed(2) : "N/A"}</b></span>
                                            </div>
                                        </div>

                                        <div class="oge-ue-score-group">
                                            <span class="oge-ue-badge ${uColor}">
                                                ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}
                                            </span>
                                            <span class="oge-ue-chevron">▼</span>
                                        </div>
                                    </div>

                                    <!-- Barre de progression -->
                                    <div class="oge-ue-progress-track">
                                        <div class="oge-ue-progress-fill" style="width: ${pct}%; background: ${fillColor};"></div>
                                    </div>

                                    <!-- Panneau déplié : Liste verticale des notes -->
                                    ${isExpanded ? this.renderUnfoldedNotes(ue, idx) : ""}
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>

                <!-- Pied de page -->
                <div class="oge-dashboard-footer">
                    <button id="oge-copy-synthesis" class="oge-footer-btn" type="button">
                        📋 Copier la synthèse
                    </button>

                    <button id="oge-toggle-raw" class="oge-raw-toggle-btn" type="button">
                        📄 Basculer vers Tableau Brut
                    </button>
                </div>
            </div>
        `;

        this.bindEvents();
    }

    private renderUnfoldedNotes(ue: UE, ueIdx: number): string {
        const allNotes = this.extractNotesForUE(ueIdx, ue);
        const resNotes = allNotes.filter(n => n.pole === "ressources");
        const saeNotes = allNotes.filter(n => n.pole === "sae");

        const isAddingRes = this.activeAddNotePole?.ueIndex === ueIdx && this.activeAddNotePole?.pole === "ressources";
        const isAddingSae = this.activeAddNotePole?.ueIndex === ueIdx && this.activeAddNotePole?.pole === "sae";

        return `
            <div class="oge-ue-unfolded">
                <!-- Groupe Pôle Ressources -->
                <div class="oge-pole-group">
                    <div class="oge-pole-header">
                        <span>Ressources (coeff ${ue.Details.PoleCCCoeff ?? 60})</span>
                    </div>

                    <div class="oge-notes-vertical-list">
                        ${resNotes.map(n => this.renderNoteRow(n)).join("")}

                        <button class="oge-note-add-row" data-action="start-add-note" data-ue="${ueIdx}" data-pole="ressources" type="button">
                            <span>+</span>
                            <span>Ajouter une note projetée</span>
                        </button>
                    </div>

                    ${isAddingRes ? this.renderAddNoteInline(ueIdx, "ressources") : ""}
                </div>

                <!-- Groupe Pôle SAÉ -->
                <div class="oge-pole-group">
                    <div class="oge-pole-header">
                        <span>SAÉ (coeff ${ue.Details.PoleSAECoeff ?? 40})</span>
                    </div>

                    <div class="oge-notes-vertical-list">
                        ${saeNotes.map(n => this.renderNoteRow(n)).join("")}

                        <button class="oge-note-add-row" data-action="start-add-note" data-ue="${ueIdx}" data-pole="sae" type="button">
                            <span>+</span>
                            <span>Ajouter une note projetée</span>
                        </button>
                    </div>

                    ${isAddingSae ? this.renderAddNoteInline(ueIdx, "sae") : ""}
                </div>
            </div>
        `;
    }

    private renderNoteRow(n: NoteItem): string {
        const isDisabled = this.disabledNoteIds.has(n.id);
        const color = !isNaN(n.grade) ? DOMElementBuilder.GetColor(n.grade) : "Black";

        return `
            <div class="oge-note-row ${isDisabled ? "is-disabled" : ""} ${n.isCustom ? "is-custom" : ""}" data-action="toggle-note" data-note-id="${n.id}">
                <div class="oge-note-row-left">
                    <span class="oge-note-bullet">•</span>
                    <div class="oge-note-text-group">
                        <span class="oge-note-title">${n.sectionName || "Note"}</span>
                        <span class="oge-note-source">${n.resourceName}</span>
                    </div>
                </div>

                <div class="oge-note-row-right">
                    <span class="oge-note-coeff-badge">Coeff ${n.coefficient}</span>
                    <span class="oge-note-grade-val ${color}">
                        ${!isNaN(n.grade) ? n.grade.toFixed(2) : "N/A"} <small>/ 20</small>
                    </span>
                    ${n.isCustom ? `
                        <button class="oge-note-remove-btn" data-action="remove-custom-note" data-note-id="${n.id}" type="button" title="Supprimer">✕</button>
                    ` : ""}
                </div>
            </div>
        `;
    }

    private renderAddNoteInline(ueIdx: number, pole: "ressources" | "sae"): string {
        return `
            <div class="oge-add-note-inline">
                <div class="oge-add-input-group">
                    <span class="oge-add-label">Note :</span>
                    <input type="number" step="0.25" min="0" max="20" value="12" class="oge-add-input" id="oge-input-grade" autofocus />
                    <span class="oge-add-label">/20</span>
                </div>

                <div class="oge-add-input-group">
                    <span class="oge-add-label">Coeff :</span>
                    <input type="number" step="0.5" min="0.5" max="20" value="1" class="oge-add-input" id="oge-input-coeff" />
                </div>

                <button class="oge-add-btn-confirm" data-action="confirm-add-note" data-ue="${ueIdx}" data-pole="${pole}" type="button">
                    Ajouter
                </button>
                <button class="oge-add-btn-cancel" data-action="cancel-add-note" type="button">
                    Annuler
                </button>
            </div>
        `;
    }

    private bindEvents(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        // Toggle Accordéon UE
        const accordions = root.querySelectorAll('[data-action="toggle-ue"]');
        accordions.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ueIdx = parseInt((btn as HTMLElement).dataset.ueIndex ?? "-1", 10);
                this.expandedUEIndex = this.expandedUEIndex === ueIdx ? null : ueIdx;
                this.activeAddNotePole = null;
                this.render();
            };
        });

        // Activer / Désactiver une note
        const noteRows = root.querySelectorAll('[data-action="toggle-note"]');
        noteRows.forEach(row => {
            (row as HTMLElement).onclick = (e) => {
                if ((e.target as HTMLElement).dataset.action === "remove-custom-note") return;

                const noteId = (row as HTMLElement).dataset.noteId;
                if (noteId) {
                    if (this.disabledNoteIds.has(noteId)) {
                        this.disabledNoteIds.delete(noteId);
                    } else {
                        this.disabledNoteIds.add(noteId);
                    }
                    this.render();
                }
            };
        });

        // Suppression d'une note custom
        const removeBtns = root.querySelectorAll('[data-action="remove-custom-note"]');
        removeBtns.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const noteId = (btn as HTMLElement).dataset.noteId;
                if (noteId) {
                    this.customNotes = this.customNotes.filter(cn => cn.id !== noteId);
                    this.disabledNoteIds.delete(noteId);
                    this.render();
                }
            };
        });

        // Ouvrir le formulaire d'ajout
        const addRows = root.querySelectorAll('[data-action="start-add-note"]');
        addRows.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ueIdx = parseInt((btn as HTMLElement).dataset.ue ?? "0", 10);
                const pole = (btn as HTMLElement).dataset.pole as "ressources" | "sae";
                this.activeAddNotePole = { ueIndex: ueIdx, pole };
                this.render();
            };
        });

        // Confirmer l'ajout de note
        const confirmBtn = root.querySelector('[data-action="confirm-add-note"]');
        if (confirmBtn) {
            (confirmBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ueIdx = parseInt((confirmBtn as HTMLElement).dataset.ue ?? "0", 10);
                const pole = (confirmBtn as HTMLElement).dataset.pole as "ressources" | "sae";

                const gradeInput = document.getElementById("oge-input-grade") as HTMLInputElement;
                const coeffInput = document.getElementById("oge-input-coeff") as HTMLInputElement;

                const grade = gradeInput ? parseFloat(gradeInput.value) : 12;
                const coeff = coeffInput ? parseFloat(coeffInput.value) : 1;

                if (!isNaN(grade) && !isNaN(coeff) && coeff > 0) {
                    this.customNoteCounter++;
                    this.customNotes.push({
                        id: `custom_note_${this.customNoteCounter}`,
                        ueIndex: ueIdx,
                        pole,
                        resourceName: pole === "ressources" ? "Ressource" : "SAÉ",
                        sectionName: "Note Projetée",
                        grade: Math.min(20, Math.max(0, grade)),
                        coefficient: coeff,
                        isCustom: true
                    });
                }

                this.activeAddNotePole = null;
                this.render();
            };
        }

        // Annuler l'ajout
        const cancelBtn = root.querySelector('[data-action="cancel-add-note"]');
        if (cancelBtn) {
            (cancelBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                this.activeAddNotePole = null;
                this.render();
            };
        }

        // Réinitialiser la simulation
        const resetBtn = document.getElementById("oge-reset-all-sim");
        if (resetBtn) {
            resetBtn.onclick = () => {
                this.disabledNoteIds.clear();
                this.customNotes = [];
                this.render();
            };
        }

        // Copier la synthèse
        const copyBtn = document.getElementById("oge-copy-synthesis");
        if (copyBtn) {
            copyBtn.onclick = () => {
                const text = this.generateSummaryText();
                navigator.clipboard.writeText(text).then(() => {
                    copyBtn.textContent = "✅ Synthèse copiée !";
                    setTimeout(() => {
                        if (copyBtn) copyBtn.textContent = "📋 Copier la synthèse";
                    }, 2000);
                });
            };
        }

        // Basculer vers Tableau Brut
        const toggleRawBtn = document.getElementById("oge-toggle-raw");
        if (toggleRawBtn) {
            toggleRawBtn.onclick = () => {
                this.applyViewMode("raw");
            };
        }
    }

    private generateSummaryText(): string {
        const stats = this.computeGlobalStats();
        const avg = stats.semesterAvg;
        let summary = `🎓 Bilan Semestre OGE Parser Max\n`;
        summary += `Moyenne générale : ${!isNaN(avg) ? avg.toFixed(2) : "N/A"}/20 ${stats.isSimulated ? `(Simulée : ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)})` : ""}\n\n`;

        this.semester.UEList.forEach((ue, i) => {
            const uAvg = stats.ueAverages[i];
            summary += `- ${ue.Name || `UE ${i + 1}`} : ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}/20\n`;
        });

        return summary;
    }
}
