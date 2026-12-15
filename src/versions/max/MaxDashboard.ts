import {Semestre} from "../../core/model/elements/Semestre";
import {UE} from "../../core/model/elements/UE";
import {Section} from "../../core/model/elements/Section";
import {Note} from "../../core/model/elements/Note";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {GradeParser} from "../../core/model/parsing/GradeParser";
import {formatCoeff, inferCompetencyNumber, setHtmlContent, simplifyUEName} from "./DomUtils";
import {OgeTheme} from "./OgeTheme";
import {OgeShell} from "./OgeShell";
import {BLOCKING_COMPETENCIES, BLOCKING_TOOLTIP, SemesterStore, StoredSemester} from "./SemesterStore";
import {renderJourneySection} from "./JourneyRenderer";

export interface NoteItem {
    id: string;
    ueIndex: number;
    resIndex: number;
    secIndex: number;
    pole: "ressources" | "sae";
    resourceName: string;
    sectionName: string;
    grade: number;
    noteCoeff: number;
    sectionCoeff: number;
    resourceCoeff: number;
    coefficient: number;
    isCustom?: boolean;
    sharedGroupId?: string;
    originalGrade?: number;
}

export type ViewMode = "max" | "raw" | "basic";

/**
 * Dashboard Max - Calque pleine page au-dessus de tout
 * avec barre unifiée OgeShell, stockage local des semestres et comparaisons parcours.
 *
 * Dépend directement du socle rétro-ingéniéré d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) : `Semestre`, `UE`, `Section`,
 * `Note`, `GradeParser` et `DOMElementBuilder` — voir README.md (art. L122-6-1 CPI).
 */
export class MaxDashboard {
    private readonly ROOT_ID = "oge-max-root";
    private readonly SELECTED_SEM_KEY = "oge_selected_sem_key_v1";
    private semester: Semestre;
    private readonly strategy: FixedCalculationStrategy;
    private readonly store: SemesterStore;
    private selectedTabIndex: number | null = null;
    private cachedResourceNames: string[][] | null = null;
    private cachedSectionNames: string[][][] | null = null;
    private cachedJuryDate: string | null = null;
    private autoSyncScheduled: boolean = false;

    // Mode d'affichage actif : 'max', 'raw' (Origin) ou 'basic'
    private currentViewMode: ViewMode = "max";

    // État d'affichage
    private expandedUEIndex: number | null = null;
    private poleViewMode: "all" | "ressources" | "sae" = "all";
    private isAddModalOpen: boolean = false;
    private addFormResource: string = "";
    private addFormUEIndex: number | null = null;
    private editingNote: {
        id: string;
        label: string;
        originalGrade: number;
        currentGrade: number;
        isCustom: boolean;
        sharedGroupId?: string;
    } | null = null;

    // Simulation granulaire par note
    private disabledNoteIds: Set<string> = new Set<string>();
    private editedNoteGrades: Map<string, number> = new Map<string, number>();
    private customNotes: NoteItem[] = [];
    private customNoteCounter: number = 0;

    public constructor(semester: Semestre) {
        this.semester = semester;
        this.strategy = new FixedCalculationStrategy();

        // Récupère la préférence enregistrée (par défaut 'max')
        if (typeof localStorage !== "undefined") {
            const saved = localStorage.getItem("oge_selected_view");
            if (saved === "raw" || saved === "max" || saved === "basic") {
                this.currentViewMode = saved;
            }
        }

        this.store = SemesterStore.Instance;
        this.init();
    }

    public Update(semester: Semestre): void {
        if (this.semester !== semester) {
            this.resetSimulationState();
        }
        this.semester = semester;
        this.selectedTabIndex = null;
        this.cachedResourceNames = null;
        this.cachedSectionNames = null;
        this.cachedJuryDate = this.readJuryDateFromDom();
        this.store.ingestCurrentDom(this.semester);
        this.persistSelectedTabTitle(this.store.Tabs[this.store.ActiveIndex]?.title);
        this.render();
        this.applyViewMode(this.currentViewMode);
    }

    private resetSimulationState(): void {
        this.expandedUEIndex = null;
        this.isAddModalOpen = false;
        this.addFormResource = "";
        this.editingNote = null;
        this.disabledNoteIds.clear();
        this.editedNoteGrades.clear();
        this.customNotes = [];
    }

    // Réutilise l'ID #mainBilanForm:bilanAvantJuryMobilePanel1 et la regex de date de MainPageGradeDisplay.ts (Helix / helix7090)
    private readJuryDateFromDom(): string | null {
        const juryPanel = document.getElementById("mainBilanForm:bilanAvantJuryMobilePanel1");
        const juryDateMatch = juryPanel?.textContent?.replace(/\s+/g, " ").match(/\d{1,2}\s+\S+\s+20\d\d/);
        return juryDateMatch ? juryDateMatch[0] : (juryPanel ? "5 Mars 2027" : null);
    }

    private getOverlayMountTarget(): HTMLElement {
        return (document.querySelector(".layout-main") as HTMLElement | null) ?? document.body;
    }

    private init(): void {
        OgeTheme.apply();
        OgeShell.Ensure();

        const mountTarget = this.getOverlayMountTarget();
        let root = document.getElementById(this.ROOT_ID);
        if (!root) {
            root = document.createElement("div");
            root.id = this.ROOT_ID;
            mountTarget.appendChild(root);
        }

        this.cachedJuryDate = this.readJuryDateFromDom();
        this.store.ingestCurrentDom(this.semester);
        this.restoreSavedSemesterSelection();
        this.store.onChange(() => {
            this.render();
        });

        this.render();
        this.applyViewMode(this.currentViewMode);
        this.scheduleMissingSemestersSync();
    }

    private persistSelectedTabTitle(title?: string | null): void {
        if (!title || typeof localStorage === "undefined") return;
        try {
            localStorage.setItem(this.SELECTED_SEM_KEY, title);
        } catch {
            // ignore
        }
    }

    private restoreSavedSemesterSelection(): void {
        try {
            const savedTitle = localStorage.getItem(this.SELECTED_SEM_KEY);
            if (!savedTitle) return;
            const targetTab = this.store.Tabs.find(t => t.title === savedTitle);
            if (!targetTab || targetTab.index === this.store.ActiveIndex) return;
            const stored = this.store.getStoredByTabIndex(targetTab.index);
            if (stored) {
                const reconstructed = this.store.reconstructSemester(stored);
                this.semester = reconstructed.semester;
                this.selectedTabIndex = targetTab.index;
                this.cachedResourceNames = reconstructed.resourceNames;
                this.cachedSectionNames = reconstructed.sectionNames;
                this.cachedJuryDate = stored.juryDate ?? null;
            }
        } catch {
            // ignore
        }
    }

    private scheduleMissingSemestersSync(): void {
        if (this.autoSyncScheduled) return;
        this.autoSyncScheduled = true;
        void this.store.syncSilently(false);
    }

    private applyStoredSemester(tabIdx: number, stored: StoredSemester): void {
        const reconstructed = this.store.reconstructSemester(stored);
        this.resetSimulationState();
        this.semester = reconstructed.semester;
        this.selectedTabIndex = tabIdx;
        this.cachedResourceNames = reconstructed.resourceNames;
        this.cachedSectionNames = reconstructed.sectionNames;
        this.cachedJuryDate = stored.juryDate ?? null;
        this.render();
    }

    private setHtmlContent(target: HTMLElement, html: string): void {
        setHtmlContent(target, html);
    }

    private updateHeaderControls(): void {
        const shell = OgeShell.Ensure();

        shell.setRightControls(`
            <div class="oge-header-view-selector">
                <button id="oge-view-btn-max" class="oge-header-view-btn ${this.currentViewMode === "max" ? "is-active" : ""}" type="button">
                    <span>Max</span>
                </button>
                <button id="oge-view-btn-raw" class="oge-header-view-btn ${this.currentViewMode === "raw" ? "is-active" : ""}" type="button">
                    <span>Origin</span>
                </button>
                <button id="oge-view-btn-basic" class="oge-header-view-btn ${this.currentViewMode === "basic" ? "is-active" : ""}" type="button">
                    <span>Basic</span>
                </button>
            </div>
        `, (container) => {
            const btnMax = container.querySelector("#oge-view-btn-max") as HTMLElement | null;
            const btnRaw = container.querySelector("#oge-view-btn-raw") as HTMLElement | null;
            const btnBasic = container.querySelector("#oge-view-btn-basic") as HTMLElement | null;

            if (btnMax) btnMax.onclick = () => this.applyViewMode("max");
            if (btnRaw) btnRaw.onclick = () => this.applyViewMode("raw");
            if (btnBasic) btnBasic.onclick = () => this.applyViewMode("basic");
        });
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

        if (root) {
            root.style.display = isMax ? "block" : "none";
        }

        document.body.classList.toggle("oge-show-raw-tables", mode === "raw");
        document.body.classList.toggle("oge-show-basic-tables", mode === "basic");
        document.body.style.overflow = isMax ? "hidden" : "";

        if (!isMax && this.selectedTabIndex !== null) {
            const form = document.getElementById("mainBilanForm");
            const domActiveIdx = form ? this.store.readTabsFromRoot(form).activeIndex : -1;
            if (domActiveIdx !== this.selectedTabIndex) {
                const tabLinks = document.querySelectorAll("#mainBilanForm .ui-tabmenuitem a");
                const targetLink = tabLinks[this.selectedTabIndex] as HTMLElement | undefined;
                if (targetLink) {
                    targetLink.click();
                }
            }
        }

        this.updateHeaderControls();
    }

    /**
     * Extrait les notes réelles de l'UE dans l'ordre chronologique exact d'ajout sur OGE.
     * Parcourt la hiérarchie `UE` / `Ressource` / `Section` / `Note` issue d'OGE Parser v5.7 d'Helix (`helix7090`).
     */
    private extractNotesForUE(ueIndex: number, ue: UE): NoteItem[] {
        const notes: NoteItem[] = [];
        const saeCutoff = ue.SAEIndex;

        // Parcours ordonné des ressources et des sections telles qu'affichées dans OGE
        ue.Ressources.forEach((res, resIdx) => {
            const isSAE = resIdx >= saeCutoff;
            const pole: "ressources" | "sae" = isSAE ? "sae" : "ressources";

            let resName = this.getResourceDisplayName(
                ueIndex,
                resIdx,
                isSAE ? `SAÉ ${resIdx - saeCutoff + 1}` : `R${resIdx + 1}`
            );

            const resCoeff = res.Coefficient > 0 ? res.Coefficient : 1.0;
            const sections = res.SubElements as Section[];
            sections.forEach((sec, secIdx) => {
                const secName = this.getSectionDisplayName(ueIndex, resIdx, secIdx, `Éval ${secIdx + 1}`);

                const secCoeff = sec.Coefficient > 0 ? sec.Coefficient : 1.0;
                const noteElements = sec.SubElements as Note[];
                const validNotesTotalCoeff = noteElements.reduce((acc, n) => {
                    const nc = n.Coefficient > 0 ? n.Coefficient : 1.0;
                    return !isNaN(n.Average) ? acc + nc : acc;
                }, 0);

                noteElements.forEach((note, noteIdx) => {
                    const id = `ue_${ueIndex}_r_${resIdx}_s_${secIdx}_n_${noteIdx}`;
                    const noteCoeff = note.Coefficient > 0 ? note.Coefficient : 1.0;
                    const effectiveCoeff = validNotesTotalCoeff > 0
                        ? secCoeff * (noteCoeff / validNotesTotalCoeff)
                        : secCoeff;
                    const editedGrade = this.editedNoteGrades.get(id);
                    notes.push({
                        id,
                        ueIndex,
                        resIndex: resIdx,
                        secIndex: secIdx,
                        pole,
                        resourceName: resName,
                        sectionName: secName,
                        grade: editedGrade !== undefined ? editedGrade : note.Average,
                        originalGrade: note.Average,
                        noteCoeff,
                        sectionCoeff: secCoeff,
                        resourceCoeff: resCoeff,
                        coefficient: effectiveCoeff,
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
     * Calcule la moyenne simulée d'une UE et ses pôles en respectant la hiérarchie OGE
     * (`UE` -> `Ressource` -> `Section` -> `Note`) issue d'OGE Parser v5.7 d'Helix (`helix7090`).
     */
    private computeUESimulatedStats(ueIndex: number, ue: UE): {
        average: number;
        ccAverage: number;
        saeAverage: number;
    } {
        const allNotes = this.extractNotesForUE(ueIndex, ue);
        const hasModifications = allNotes.some(
            n => this.disabledNoteIds.has(n.id) || this.editedNoteGrades.has(n.id) || n.isCustom
        );

        if (!hasModifications) {
            return {
                average: ue.Average,
                ccAverage: ue.GlobalCCAverage,
                saeAverage: ue.GlobalSAEAverage
            };
        }

        const saeCutoff = ue.SAEIndex;
        const ccResourceItems: { average: number; coefficient: number }[] = [];
        const saeResourceItems: { average: number; coefficient: number }[] = [];

        ue.Ressources.forEach((res, resIdx) => {
            const isSAE = resIdx >= saeCutoff;
            const sections = res.SubElements as Section[];
            const sectionItems: { average: number; coefficient: number }[] = [];

            sections.forEach((sec, secIdx) => {
                const secNotes = allNotes.filter(
                    n => !n.isCustom && n.resIndex === resIdx && n.secIndex === secIdx && !this.disabledNoteIds.has(n.id)
                );
                const secAvg = this.strategy.calculateSectionAverage(
                    secNotes.map(n => ({ grade: n.grade, coefficient: n.noteCoeff }))
                );
                if (!isNaN(secAvg)) {
                    sectionItems.push({ average: secAvg, coefficient: sec.Coefficient });
                }
            });

            const resAvg = this.strategy.calculateResourceAverage([
                ...sectionItems,
                ...allNotes
                    .filter(n => n.isCustom && n.resIndex === resIdx && !this.disabledNoteIds.has(n.id))
                    .map(cn => ({ average: cn.grade, coefficient: cn.coefficient }))
            ]);
            if (!isNaN(resAvg)) {
                const item = { average: resAvg, coefficient: res.Coefficient };
                if (isSAE) saeResourceItems.push(item);
                else ccResourceItems.push(item);
            }
        });

        // Notes projetées ajoutées au niveau du pôle (sans ressource cible)
        const poleCustomNotes = allNotes.filter(n => n.isCustom && n.resIndex === -1 && !this.disabledNoteIds.has(n.id));
        poleCustomNotes.forEach(cn => {
            if (!isNaN(cn.grade) && cn.coefficient > 0) {
                const item = { average: cn.grade, coefficient: cn.coefficient };
                if (cn.pole === "sae") saeResourceItems.push(item);
                else ccResourceItems.push(item);
            }
        });

        const avgCC = this.computeWeightedItemsAverage(ccResourceItems);
        const avgSAE = this.computeWeightedItemsAverage(saeResourceItems);

        return {
            average: this.strategy.calculateUEAverage({
                resources: [...ccResourceItems, ...saeResourceItems],
                ccAverage: avgCC,
                saeAverage: avgSAE,
                poleCCCoeff: ue.Details.PoleCCCoeff,
                poleSAECoeff: ue.Details.PoleSAECoeff
            }),
            ccAverage: avgCC,
            saeAverage: avgSAE
        };
    }

    private computeWeightedItemsAverage(items: { average: number; coefficient: number }[]): number {
        if (items.length === 0) return NaN;
        let sum = 0;
        let totalCoeff = 0;
        items.forEach(item => {
            if (!isNaN(item.average) && item.coefficient > 0) {
                sum += item.average * item.coefficient;
                totalCoeff += item.coefficient;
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
        ccAverages: number[];
        saeAverages: number[];
    } {
        const originalAvg = this.semester.Average;
        const ueStats = this.semester.UEList.map((ue, idx) => this.computeUESimulatedStats(idx, ue));
        const ueAverages = ueStats.map(s => s.average);
        const ccAverages = ueStats.map(s => s.ccAverage);
        const saeAverages = ueStats.map(s => s.saeAverage);

        const simItems = this.semester.UEList.map((ue, idx) => ({
            average: ueAverages[idx],
            coefficient: ue.Coefficient
        }));

        const semesterAvg = this.strategy.calculateSemesterAverage(simItems);
        const isSimulated = this.disabledNoteIds.size > 0 || this.editedNoteGrades.size > 0 || this.customNotes.length > 0;
        const diffSemester = !isNaN(originalAvg) && !isNaN(semesterAvg) ? semesterAvg - originalAvg : 0;

        return {
            semesterAvg,
            originalAvg,
            isSimulated,
            diffSemester,
            ueAverages,
            ccAverages,
            saeAverages
        };
    }

    private render(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const stats = this.computeGlobalStats();
        const avg = stats.semesterAvg;
        const avgDisplay = !isNaN(avg) ? avg.toFixed(2) : "N/A";
        // Réutilise DOMElementBuilder.GetColor (convention Green/Orange/Red/Black d'OGE Parser v5.7 d'Helix / helix7090) pour l'ensemble du dashboard
        const avgColor = !isNaN(avg) ? DOMElementBuilder.GetColor(avg) : "Black";

        const storeTabs = this.store.Tabs;
        const activeTabIdx = this.selectedTabIndex ?? this.store.ActiveIndex;
        const semesterTabs = (storeTabs.length > 0
            ? storeTabs.map((t) => ({
                index: t.index,
                label: t.title,
                isActive: t.index === activeTabIdx,
            }))
            : Array.from(document.querySelectorAll("#mainBilanForm .ui-tabmenuitem")).map((li, index) => ({
                index,
                label: li.querySelector("a")?.textContent?.trim() ?? `Semestre ${index + 1}`,
                isActive: index === activeTabIdx,
            }))
        );

        const juryDate = this.selectedTabIndex !== null
            ? this.cachedJuryDate
            : (this.readJuryDateFromDom() ?? this.cachedJuryDate);

        const activeTab = storeTabs[activeTabIdx];
        const activeTabTitle = activeTab?.title ?? semesterTabs.find(t => t.isActive)?.label ?? "";
        const activeSemNum = activeTab?.semester ?? null;

        const s3Stored = activeSemNum === 4
            ? Object.values(this.store.CachedSemesters).find(s => s.semester === 3) ?? null
            : null;
        const blockedUEIndices = new Set<number>();
        if (activeSemNum === 4) {
            this.semester.UEList.forEach((ue, idx) => {
                const compNum = inferCompetencyNumber(ue.Name || "", idx);
                if (!BLOCKING_COMPETENCIES.has(compNum)) return;
                const s4Val = stats.ueAverages[idx];
                const s3Val = s3Stored?.ues.find(u => u.comp === compNum)?.value ?? null;
                const annual = s3Val != null && !isNaN(s4Val) ? (s3Val + s4Val) / 2 : s4Val;
                if (!isNaN(annual) && annual < 10) {
                    blockedUEIndices.add(idx);
                }
            });
        }
        const hasBlockedUE = blockedUEIndices.size > 0;

        const validCount = stats.ueAverages.filter(u => !isNaN(u) && u >= 10).length;
        const totalUE = this.semester.UEList.length;

        const allValidated = validCount === totalUE && !hasBlockedUE;
        const isPassable = !hasBlockedUE && !isNaN(avg) && avg >= 10 && stats.ueAverages.every(u => isNaN(u) || u >= 8);

        const statusLabel = hasBlockedUE
            ? "Bloqué"
            : (allValidated ? "Valide" : (isPassable ? "Passe" : "Invalide"));

        const statusClass = hasBlockedUE
            ? "is-blocked"
            : (allValidated ? "is-valid" : (isPassable ? "is-pass" : "is-invalid"));

        const statusTooltip = hasBlockedUE
            ? BLOCKING_TOOLTIP
            : (allValidated
                ? "Toutes les UE du semestre sont ≥ 10/20."
                : (isPassable
                    ? "Moyenne générale ≥ 10/20 et aucune UE sous 8/20 (passage par compensation)."
                    : "Moyenne générale < 10/20 ou au moins une UE sous 8/20."));

        const journey = this.store.computeJourney(activeTabTitle ? {
            key: activeTabTitle,
            ueAverages: stats.ueAverages,
            semesterAvg: avg
        } : undefined);

        const publishedNotesCount = SemesterStore.CountSemesterNotes(this.semester) + this.customNotes.length;
        const hasMissingTabs = storeTabs.some(t => !this.store.hasFullDetails(this.store.CachedSemesters[t.title]));

        OgeShell.Ensure().setStatsProvider(
            () => renderJourneySection(journey, storeTabs, activeTabIdx, this.store.IsSyncing, hasMissingTabs),
            (modalBody) => {
                modalBody.querySelectorAll<HTMLElement>('[data-action="switch-semester"]').forEach(btn => {
                    btn.onclick = () => {
                        const tabIdx = parseInt(btn.dataset.tabIndex ?? "-1", 10);
                        OgeShell.Ensure().closeStats();
                        this.switchToSemesterTab(tabIdx);
                    };
                });
                const syncMissingBtn = modalBody.querySelector('[data-action="sync-missing"]') as HTMLElement | null;
                if (syncMissingBtn) {
                    syncMissingBtn.onclick = () => {
                        void this.store.syncSilently(false);
                    };
                }
            }
        );

        this.setHtmlContent(root, `
            <div class="oge-dashboard">
                <!-- Corps du Dashboard -->
                <div class="oge-dashboard-body">
                    <!-- Résumé : Moyenne Générale -->
                    <div class="oge-hero-card">
                        <div class="oge-hero-top-row">
                            <div class="oge-hero-numbers">
                                <span class="oge-hero-avg ${avgColor}">${avgDisplay}</span>
                                <span class="oge-hero-scale">/ 20</span>
                                ${stats.isSimulated ? `
                                    <span class="oge-hero-sim-badge" title="Impact de la simulation sur la moyenne générale">
                                        ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)}
                                    </span>
                                ` : ""}
                            </div>

                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                ${stats.isSimulated ? `
                                    <button id="oge-reset-all-sim" class="oge-reset-sim-btn" type="button" title="Annuler toutes les notes ajoutées, modifiées ou désactivées">
                                        Réinitialiser la simulation
                                    </button>
                                ` : ""}
                                <div class="oge-hero-status ${statusClass}" title="${statusTooltip.replace(/"/g, "&quot;")}">
                                    <span>${statusLabel}</span>
                                </div>
                            </div>
                        </div>

                        <div class="oge-hero-meta">
                            <div class="oge-hero-meta-stats">
                                <span title="Crédits européens validés sur ce semestre (1 UE ≥ 10 = 5 ECTS)">ECTS : <b>${this.semester.ECTSValidated} / 30</b></span>
                                <span title="Nombre total d'évaluations publiées dans ce semestre">Notes publiées : <b>${publishedNotesCount}</b></span>
                            </div>
                            <div class="oge-ue-rect-list" aria-label="Statut des UEs">
                                ${this.semester.UEList.map((ue, idx) => {
                                    const uAvg = stats.ueAverages[idx];
                                    const uColor = blockedUEIndices.has(idx) ? "Violet" : (!isNaN(uAvg) ? DOMElementBuilder.GetColor(uAvg) : "Black");
                                    const shortName = this.simplifyUEName(ue.Name, idx);
                                    const label = `${shortName} : ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}`;
                                    return `<button type="button" class="oge-ue-rect ${uColor}" data-action="jump-to-ue" data-ue-index="${idx}" title="${label.replace(/"/g, "&quot;")}" aria-label="${label.replace(/"/g, "&quot;")}"></button>`;
                                }).join("")}
                            </div>
                        </div>
                    </div>

                    ${semesterTabs.length > 0 ? `
                        <div class="oge-semester-tabs">
                            ${semesterTabs.map(t => `
                                <button type="button" class="oge-semester-tab ${t.isActive ? "is-active" : ""}" data-action="switch-semester" data-tab-index="${t.index}">
                                    ${t.label}
                                </button>
                            `).join("")}
                        </div>
                    ` : ""}

                    <!-- Liste des UEs -->
                    <div class="oge-ue-list">
                        ${this.semester.UEList.map((ue, idx) => {
                            const isExpanded = this.expandedUEIndex === idx;
                            const uAvg = stats.ueAverages[idx];
                            const isBlockedUE = blockedUEIndices.has(idx);
                            const uColor = isBlockedUE ? "Violet" : (!isNaN(uAvg) ? DOMElementBuilder.GetColor(uAvg) : "Black");
                            const ccAvg = stats.ccAverages[idx];
                            const saeAvg = stats.saeAverages[idx];
                            const fullUEName = ue.Name || `UE ${idx + 1}`;
                            const shortUEName = this.simplifyUEName(ue.Name, idx);
                            const pct = !isNaN(uAvg) ? Math.min(100, Math.max(0, (uAvg / 20) * 100)) : 0;
                            const fillColor = isBlockedUE
                                ? "#a855f7"
                                : (uAvg >= 10 ? "var(--oge-color-valid)" : (uAvg >= 8 ? "var(--oge-color-warning)" : "var(--oge-color-danger)"));

                            const compNum = inferCompetencyNumber(fullUEName, idx);
                            const isBlockingBut2 = (activeSemNum === 3 || activeSemNum === 4) && BLOCKING_COMPETENCIES.has(compNum);
                            const ueCardTitle = isBlockingBut2 ? `${fullUEName} — ${BLOCKING_TOOLTIP}` : fullUEName;

                            return `
                                <div class="oge-ue-card ${isExpanded ? "is-expanded" : ""} ${isBlockedUE ? "is-blocked" : ""}" data-ue-index="${idx}" data-comp="${compNum}">
                                    <div class="oge-ue-header" data-action="toggle-ue" data-ue-index="${idx}" title="Cliquer pour afficher ou masquer les notes">
                                        <div class="oge-ue-header-top">
                                            <div class="oge-ue-title-group">
                                                <div class="oge-ue-name-row">
                                                    <span class="oge-ue-name" title="${ueCardTitle.replace(/"/g, "&quot;")}">
                                                        ${shortUEName}
                                                    </span>
                                                    ${isBlockedUE ? `<span class="oge-ue-blocked-tag" title="${BLOCKING_TOOLTIP.replace(/"/g, "&quot;")}">Bloqué</span>` : ""}
                                                </div>
                                                <div class="oge-ue-frames">
                                                    <span class="oge-ue-stat-box" title="Moyenne du pôle Ressources (coeff ${ue.Details.PoleCCCoeff ?? 60})">Ressources <b>${!isNaN(ccAvg) ? ccAvg.toFixed(2) : "N/A"}</b></span>
                                                    <span class="oge-ue-stat-box" title="Moyenne du pôle SAÉ (coeff ${ue.Details.PoleSAECoeff ?? 40})">SAÉ <b>${!isNaN(saeAvg) ? saeAvg.toFixed(2) : "N/A"}</b></span>
                                                </div>
                                            </div>

                                            <div class="oge-ue-score-group">
                                                <span class="oge-ue-badge ${uColor}" title="${isBlockedUE ? BLOCKING_TOOLTIP.replace(/"/g, "&quot;") : "Moyenne de la compétence"}">
                                                    ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}
                                                </span>
                                            </div>
                                        </div>

                                        <!-- Barre de progression intégrée au bandeau -->
                                        <div class="oge-ue-progress-track">
                                            <div class="oge-ue-progress-fill" style="width: ${pct}%; background: ${fillColor};"></div>
                                        </div>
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
                        Copier la synthèse
                    </button>
                    ${juryDate ? `
                        <span class="oge-footer-note">Les vraies moyennes et classements ne seront visibles qu'à partir du <b>${juryDate}</b></span>
                    ` : ""}
                </div>
            </div>
            <div class="oge-credit-footer">OGE Parser — Projet original par Helix (helix7090) · Développé par Joachim (FreezWRLD)</div>
        `);

        this.renderFloatingLayer();
        this.formatOriginCoeffs();
        this.ensureOriginFooter();
        this.bindEvents();
    }

    private renderFloatingLayer(): void {
        let layer = document.getElementById("oge-floating-layer");
        if (!layer) {
            layer = document.createElement("div");
            layer.id = "oge-floating-layer";
            this.getOverlayMountTarget().appendChild(layer);
        }

        this.setHtmlContent(layer, `
            <button id="oge-fab-add-note" class="oge-fab-add" type="button" title="Ajouter une note de simulation" aria-label="Ajouter une note de simulation">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14"/>
                </svg>
            </button>
            ${this.isAddModalOpen ? this.renderAddNoteModal() : ""}
        `);
    }

    private formatOriginCoeffs(): void {
        const subs = document.querySelectorAll(
            "#mainBilanForm table tbody tr:not(.cell_BUT_RESSOURCE, .cell_BUT_SAE) > td:first-child > div:not(:first-child) sub"
        );
        subs.forEach(sub => {
            const raw = sub.textContent ?? "";
            const num = parseFloat(raw.replace(/[()]/g, "").replace(",", ".").trim());
            if (!isNaN(num) && num > 0) {
                sub.setAttribute("data-oge-coeff", `x${this.formatCoeff(num)}`);
            }
        });
    }

    private ensureOriginFooter(): void {
        const formEl = document.getElementById("mainBilanForm");
        if (!formEl) return;
        let footer = document.getElementById("oge-origin-footer");
        if (!footer) {
            footer = document.createElement("div");
            footer.id = "oge-origin-footer";
            footer.className = "oge-origin-credit-footer";
            footer.textContent = "OGE Parser — Projet original par Helix (helix7090) · Développé par Joachim (FreezWRLD)";
            formEl.appendChild(footer);
        }
    }

    private renderUnfoldedNotes(ue: UE, ueIdx: number): string {
        const allNotes = this.extractNotesForUE(ueIdx, ue);
        const resNotes = allNotes.filter(n => n.pole === "ressources");
        const saeNotes = allNotes.filter(n => n.pole === "sae");

        const showRes = this.poleViewMode === "all" || this.poleViewMode === "ressources";
        const showSae = this.poleViewMode === "all" || this.poleViewMode === "sae";

        return `
            <div class="oge-ue-unfolded">
                <div class="oge-semester-tabs oge-pole-switch" role="tablist" aria-label="Affichage des pôles">
                    <button type="button" class="oge-semester-tab ${this.poleViewMode === "all" ? "is-active" : ""}" data-action="switch-pole" data-pole="all">
                        Tout
                    </button>
                    <button type="button" class="oge-semester-tab ${this.poleViewMode === "ressources" ? "is-active" : ""}" data-action="switch-pole" data-pole="ressources">
                        Ressources (${resNotes.length})
                    </button>
                    <button type="button" class="oge-semester-tab ${this.poleViewMode === "sae" ? "is-active" : ""}" data-action="switch-pole" data-pole="sae">
                        SAÉ (${saeNotes.length})
                    </button>
                </div>

                <div class="oge-poles-layout ${this.poleViewMode === "all" ? "is-split" : "is-single"}">
                    ${showRes ? `
                        <div class="oge-pole-group">
                            <div class="oge-pole-header">
                                <span>PÔLE RESSOURCES</span>
                            </div>
                            <div class="oge-notes-vertical-list">
                                ${resNotes.length > 0
                                    ? this.renderPoleResources(resNotes, ue, ueIdx, "ressources")
                                    : `<div class="oge-pole-empty">Aucune note dans ce pôle.</div>`}
                            </div>
                        </div>
                    ` : ""}

                    ${showSae ? `
                        <div class="oge-pole-group">
                            <div class="oge-pole-header">
                                <span>PÔLE SAÉ</span>
                            </div>
                            <div class="oge-notes-vertical-list">
                                ${saeNotes.length > 0
                                    ? this.renderPoleResources(saeNotes, ue, ueIdx, "sae")
                                    : `<div class="oge-pole-empty">Aucune note dans ce pôle.</div>`}
                            </div>
                        </div>
                    ` : ""}
                </div>
            </div>
        `;
    }

    private stripTrailingCoeff(name: string): string {
        return name.replace(/\s*\(\d+(?:[.,]\d+)?\)\s*$/, "").trim();
    }

    private simplifyUEName(rawName: string, fallbackIndex: number): string {
        return simplifyUEName(rawName, fallbackIndex);
    }

    private normalizeResourceKey(name: string): string {
        return this.stripTrailingCoeff(name).toLowerCase();
    }

    // Invoque directement GradeParser.Instance.GetResources issu de la rétro-ingénierie d'OGE Parser v5.7 d'Helix (helix7090)
    private getResourceDisplayName(ueIdx: number, resIdx: number, fallback: string): string {
        const cached = this.cachedResourceNames?.[ueIdx]?.[resIdx];
        if (cached) return cached;
        try {
            const trEl = (GradeParser.Instance as any).GetResources?.(ueIdx)?.[resIdx];
            const labelEl = trEl?.querySelector("td:first-child > div:first-child")
                || trEl?.querySelector("td:first-child")
                || trEl?.cells?.[0];
            if (labelEl?.textContent) {
                const text = labelEl.textContent.trim().replace(/\s+/g, " ");
                if (text) return text;
            }
        } catch (_) {}
        return fallback;
    }

    // Invoque directement GradeParser.Instance.GetSections issu de la rétro-ingénierie d'OGE Parser v5.7 d'Helix (helix7090)
    private getSectionDisplayName(ueIdx: number, resIdx: number, secIdx: number, fallback: string): string {
        const cached = this.cachedSectionNames?.[ueIdx]?.[resIdx]?.[secIdx];
        if (cached) return cached;
        try {
            const secEl = (GradeParser.Instance as any).GetSections?.(ueIdx, resIdx)?.[secIdx];
            if (secEl?.textContent) {
                const raw = secEl.textContent.trim();
                const bracketIdx = raw.indexOf("[");
                if (bracketIdx > 0) {
                    return raw.slice(0, bracketIdx).trim();
                }
            }
        } catch (_) {}
        return fallback;
    }

    private renderPoleResources(poleNotes: NoteItem[], ue: UE, ueIdx: number, pole: "ressources" | "sae"): string {
        if (poleNotes.length === 0) return "";

        const groups = new Map<string, { resIdx: number; notes: NoteItem[] }>();
        poleNotes.forEach(n => {
            const key = n.resIndex >= 0 ? `r_${n.resIndex}` : `c_${n.resourceName}`;
            const existing = groups.get(key) ?? { resIdx: n.resIndex, notes: [] };
            existing.notes.push(n);
            groups.set(key, existing);
        });

        return Array.from(groups.values()).map(({ resIdx, notes: groupNotes }) => {
            const rawTitle = groupNotes[0].resourceName || "Ressource simulée";
            const cleanTitle = this.stripTrailingCoeff(rawTitle) || rawTitle;
            const resCoeff = resIdx >= 0 && ue.Ressources[resIdx]
                ? ue.Ressources[resIdx].Coefficient
                : groupNotes[0].resourceCoeff;
            let resAvg = NaN;

            if (resIdx >= 0 && ue.Ressources[resIdx]) {
                const sections = ue.Ressources[resIdx].SubElements as Section[];
                const secItems: { average: number; coefficient: number }[] = [];
                sections.forEach((sec, secIdx) => {
                    const secNotes = groupNotes.filter(
                        n => !n.isCustom && n.secIndex === secIdx && !this.disabledNoteIds.has(n.id)
                    );
                    const secAvg = this.strategy.calculateSectionAverage(
                        secNotes.map(n => ({ grade: n.grade, coefficient: n.noteCoeff }))
                    );
                    if (!isNaN(secAvg)) {
                        secItems.push({ average: secAvg, coefficient: sec.Coefficient });
                    }
                });
                const customInRes = groupNotes.filter(n => n.isCustom && !this.disabledNoteIds.has(n.id));
                customInRes.forEach(cn => {
                    if (!isNaN(cn.grade) && cn.coefficient > 0) {
                        secItems.push({ average: cn.grade, coefficient: cn.coefficient });
                    }
                });
                resAvg = this.strategy.calculateResourceAverage(secItems);
            } else {
                const enabledCustom = groupNotes.filter(n => !this.disabledNoteIds.has(n.id));
                resAvg = this.computeWeightedItemsAverage(
                    enabledCustom.map(n => ({ average: n.grade, coefficient: n.coefficient }))
                );
            }

            const avgColor = !isNaN(resAvg) ? DOMElementBuilder.GetColor(resAvg) : "Black";
            const avgText = !isNaN(resAvg) ? resAvg.toFixed(2) : "N/A";

            const displayTitle = this.formatResourceTitle(cleanTitle);
            const resHeat = Math.min(1, Math.max(0, Math.floor(resCoeff / 10) / 6)).toFixed(2);

            return `
                <div class="oge-res-group is-${pole}">
                    <div class="oge-res-header">
                        <div class="oge-res-title-wrap">
                            <span class="oge-res-name" title="${cleanTitle.replace(/"/g, "&quot;")}">${displayTitle}</span>
                        </div>
                        <div class="oge-res-header-right">
                            ${resIdx >= 0 ? `
                                <button type="button" class="oge-res-add-btn" data-action="start-add-note-res" data-ue="${ueIdx}" data-res="${resIdx}" data-pole="${pole}" data-res-name="${cleanTitle.replace(/"/g, "&quot;")}" title="Ajouter une note de simulation à cette ressource">+ Note</button>
                            ` : ""}
                            <span class="oge-res-avg ${avgColor}">
                                Moyenne : ${avgText}
                                ${resCoeff > 0 ? `<span class="oge-chip-coeff oge-res-chip-coeff" style="--coeff-heat: ${resHeat};">x${this.formatCoeff(resCoeff)}</span>` : ""}
                            </span>
                        </div>
                    </div>
                    <div class="oge-res-notes-list">
                        ${this.renderGroupedNotes(groupNotes)}
                    </div>
                </div>
            `;
        }).join("");
    }

    private formatResourceTitle(title: string): string {
        return title
            .replace(/^R\s*(\d+)\.(\d+)\b/i, (_, s, n) => `${s}.${n.padStart(2, "0")}`)
            .replace(/^SA[EÉ]\s*(\d+)\.(?:[A-Za-zÀ-ÿ]+\.)?0*(\d+)\b/i, (_, s, n) => `S${s}.${n}`);
    }

    private formatCoeff(value: number): string {
        return formatCoeff(value);
    }

    private renderGroupedNotes(notes: NoteItem[]): string {
        const typeGroups = new Map<string, { label: string; notes: NoteItem[] }>();
        notes.forEach(n => {
            const label = (n.sectionName || "Note").trim();
            const key = label.toLowerCase();
            const existing = typeGroups.get(key) ?? { label, notes: [] };
            existing.notes.push(n);
            typeGroups.set(key, existing);
        });

        return Array.from(typeGroups.values()).map(({ label, notes: typeNotes }) => {
            if (typeNotes.length === 1) {
                return this.renderNoteRow(typeNotes[0]);
            }

            const activeNotes = typeNotes.filter(n => !this.disabledNoteIds.has(n.id));
            const groupAvg = this.computeWeightedItemsAverage(
                activeNotes.map(n => ({ average: n.grade, coefficient: n.coefficient }))
            );
            const groupAvgColor = !isNaN(groupAvg) ? DOMElementBuilder.GetColor(groupAvg) : "Black";
            const groupAvgText = !isNaN(groupAvg) ? groupAvg.toFixed(2) : "N/A";
            const totalCoeff = typeNotes.reduce((acc, n) => acc + (n.coefficient > 0 ? n.coefficient : 0), 0);
            const groupHeat = Math.min(1, Math.max(0, (totalCoeff - 1) / 9)).toFixed(2);

            return `
                <div class="oge-note-group">
                    <div class="oge-note-group-header">
                        <div class="oge-note-group-left">
                            <span class="oge-note-title" title="${label.replace(/"/g, "&quot;")}">${label}</span>
                        </div>
                        <div class="oge-note-group-right">
                            <span class="oge-note-grade-val ${groupAvgColor}">${groupAvgText}</span>
                            <span class="oge-chip-coeff" style="--coeff-heat: ${groupHeat};">x${this.formatCoeff(totalCoeff)}</span>
                        </div>
                    </div>
                    <div class="oge-note-group-items">
                        ${typeNotes.map(n => this.renderNoteChip(n)).join("")}
                    </div>
                </div>
            `;
        }).join("");
    }

    private getNoteStateClasses(n: NoteItem): string {
        const isDisabled = this.disabledNoteIds.has(n.id);
        const isEdited = this.editedNoteGrades.has(n.id);
        return `${isDisabled ? "is-disabled" : ""} ${n.isCustom ? "is-custom" : ""} ${isEdited ? "is-edited" : ""}`.trim();
    }

    private renderNoteActions(n: NoteItem): string {
        const color = !isNaN(n.grade) ? DOMElementBuilder.GetColor(n.grade) : "Black";
        const heat = Math.min(1, Math.max(0, (n.coefficient - 1) / 9)).toFixed(2);
        return `
            <button class="oge-note-edit-btn" data-action="edit-note" data-note-id="${n.id}" data-ue-index="${n.ueIndex}" type="button" title="Modifier cette note (simulation)" aria-label="Modifier cette note">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 20h9"/>
                    <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>
                </svg>
            </button>
            <span class="oge-note-grade-val ${color}">
                ${!isNaN(n.grade) ? n.grade.toFixed(2) : "N/A"}
            </span>
            <span class="oge-chip-coeff" style="--coeff-heat: ${heat};">x${this.formatCoeff(n.coefficient)}</span>
            ${n.isCustom ? `
                <button class="oge-note-remove-btn" data-action="remove-custom-note" data-note-id="${n.id}" type="button" title="Supprimer">✕</button>
            ` : ""}
        `;
    }

    private renderNoteChip(n: NoteItem): string {
        return `
            <div class="oge-note-chip ${this.getNoteStateClasses(n)}" data-action="toggle-note" data-note-id="${n.id}" title="${(n.sectionName || "Note").replace(/"/g, "&quot;")}">
                ${this.renderNoteActions(n)}
            </div>
        `;
    }

    private renderNoteRow(n: NoteItem): string {
        return `
            <div class="oge-note-row ${this.getNoteStateClasses(n)}" data-action="toggle-note" data-note-id="${n.id}" title="${(n.sectionName || "Note").replace(/"/g, "&quot;")}">
                <div class="oge-note-row-left">
                    <span class="oge-note-title">${n.sectionName || "Note"}</span>
                </div>

                <div class="oge-note-row-right">
                    ${this.renderNoteActions(n)}
                </div>
            </div>
        `;
    }

    private getAllUniqueResources(): string[] {
        const seen = new Set<string>();
        const list: string[] = [];
        this.semester.UEList.forEach((ueItem, uIdx) => {
            ueItem.Ressources.forEach((_, rIdx) => {
                const rawName = this.getResourceDisplayName(uIdx, rIdx, "");
                const cleanName = this.stripTrailingCoeff(rawName);
                const key = cleanName.toLowerCase();
                if (cleanName && !seen.has(key)) {
                    seen.add(key);
                    list.push(cleanName);
                }
            });
        });
        return list;
    }

    private renderAddNoteModal(): string {
        if (this.editingNote) {
            const ed = this.editingNote;
            const defaultGrade = !isNaN(ed.currentGrade) ? parseFloat(ed.currentGrade.toFixed(2)) : 12;
            const origLabel = !ed.isCustom && !isNaN(ed.originalGrade) && this.editedNoteGrades.has(ed.id)
                ? ` · Originale : ${ed.originalGrade.toFixed(2)}/20`
                : "";

            return `
                <div class="oge-sim-modal-backdrop" id="oge-sim-modal-backdrop">
                    <div class="oge-sim-modal" role="dialog" aria-modal="true" aria-label="Modifier la note">
                        <div class="oge-sim-modal-title">Modifier la note</div>
                        <div class="oge-sim-modal-subtitle">${ed.label}${origLabel}</div>

                        <div class="oge-sim-metrics-row">
                            <div class="oge-sim-field">
                                <label class="oge-add-label" for="oge-input-grade">Note simulée</label>
                                <div class="oge-bareme-group">
                                    <div class="oge-stepper">
                                        <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="-0.5">-</button>
                                        <input type="number" step="0.25" min="0" value="${defaultGrade}" class="oge-add-input" id="oge-input-grade" />
                                        <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="0.5">+</button>
                                    </div>
                                    <span class="oge-bareme-slash">/</span>
                                    <input type="number" step="1" min="1" value="20" class="oge-add-input oge-bareme-input" id="oge-input-bareme" aria-label="Barème" />
                                </div>
                            </div>
                        </div>

                        <div class="oge-sim-actions">
                            ${!ed.isCustom && this.editedNoteGrades.has(ed.id) ? `
                                <button class="oge-add-btn-reset" data-action="reset-edit-note" type="button">Rétablir</button>
                            ` : ""}
                            <button class="oge-add-btn-cancel" data-action="cancel-add-note" type="button">Annuler</button>
                            <button class="oge-add-btn-confirm" data-action="confirm-edit-note" type="button">Simuler</button>
                        </div>
                    </div>
                </div>
            `;
        }

        const resources = this.getAllUniqueResources();
        const initialRes = this.stripTrailingCoeff(this.addFormResource);

        return `
            <div class="oge-sim-modal-backdrop" id="oge-sim-modal-backdrop">
                <div class="oge-sim-modal" role="dialog" aria-modal="true" aria-label="Ajouter une note de simulation">
                    <div class="oge-sim-modal-title">Ajouter une note de simulation</div>

                    <div class="oge-sim-field">
                        <label class="oge-add-label" for="oge-sim-resource-input">Ressource</label>
                        <div class="oge-combobox" id="oge-combobox">
                            <input type="text" id="oge-sim-resource-input" class="oge-combobox-input" value="${initialRes.replace(/"/g, "&quot;")}" placeholder="Choisir ou saisir une ressource..." autocomplete="off" />
                            <button type="button" class="oge-combobox-toggle" id="oge-combobox-toggle" aria-label="Afficher les ressources">▾</button>
                            <div class="oge-combobox-list" id="oge-combobox-list">
                                ${resources.map(r => `
                                    <button type="button" class="oge-combobox-option" data-res-option="${r.replace(/"/g, "&quot;")}">${r}</button>
                                `).join("")}
                            </div>
                        </div>
                    </div>

                    <div class="oge-sim-metrics-row">
                        <div class="oge-sim-field">
                            <label class="oge-add-label" for="oge-input-grade">Note</label>
                            <div class="oge-bareme-group">
                                <div class="oge-stepper">
                                    <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="-0.5">-</button>
                                    <input type="number" step="0.25" min="0" value="12" class="oge-add-input" id="oge-input-grade" />
                                    <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="0.5">+</button>
                                </div>
                                <span class="oge-bareme-slash">/</span>
                                <input type="number" step="1" min="1" value="20" class="oge-add-input oge-bareme-input" id="oge-input-bareme" aria-label="Barème" />
                            </div>
                        </div>

                        <div class="oge-sim-field">
                            <label class="oge-add-label" for="oge-input-coeff">Coef</label>
                            <div class="oge-stepper">
                                <button type="button" class="oge-stepper-btn" data-step-target="oge-input-coeff" data-step="-0.5">-</button>
                                <input type="number" step="0.5" min="0.5" max="40" value="1" class="oge-add-input" id="oge-input-coeff" />
                                <button type="button" class="oge-stepper-btn" data-step-target="oge-input-coeff" data-step="0.5">+</button>
                            </div>
                        </div>
                    </div>

                    <label class="oge-sim-checkbox-row" title="Si coché, la note simulée est aussi ajoutée dans les autres UE qui partagent cette matière.">
                        <input type="checkbox" id="oge-input-replicate" checked />
                        <span>Répliquer dans les autres UE contenant cette matière</span>
                    </label>

                    <div class="oge-sim-actions">
                        <button class="oge-add-btn-cancel" data-action="cancel-add-note" type="button">Annuler</button>
                        <button class="oge-add-btn-confirm" data-action="confirm-add-note" type="button">Ajouter</button>
                    </div>
                </div>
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
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        });

        // Cliquer sur un rectangle UE pour ouvrir et scroller vers l'UE concernée
        const ueRects = root.querySelectorAll('[data-action="jump-to-ue"]');
        ueRects.forEach(rect => {
            (rect as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ueIdx = parseInt((rect as HTMLElement).dataset.ueIndex ?? "-1", 10);
                if (ueIdx < 0) return;
                this.expandedUEIndex = ueIdx;
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
                const card = document.querySelector(`#oge-max-root .oge-ue-card[data-ue-index="${ueIdx}"]`);
                card?.scrollIntoView({ behavior: "smooth", block: "start" });
            };
        });

        // Activer / Désactiver une note
        const noteRows = root.querySelectorAll('[data-action="toggle-note"]');
        noteRows.forEach(row => {
            (row as HTMLElement).onclick = (e) => {
                if ((e.target as HTMLElement).closest('[data-action="remove-custom-note"], [data-action="edit-note"]')) return;

                const noteId = (row as HTMLElement).dataset.noteId;
                if (noteId) {
                    const customNote = this.customNotes.find(cn => cn.id === noteId);
                    const targetIds = customNote?.sharedGroupId
                        ? this.customNotes.filter(cn => cn.sharedGroupId === customNote.sharedGroupId).map(cn => cn.id)
                        : [noteId];
                    const shouldEnable = this.disabledNoteIds.has(noteId);
                    targetIds.forEach(id => {
                        if (shouldEnable) this.disabledNoteIds.delete(id);
                        else this.disabledNoteIds.add(id);
                    });
                    this.render();
                }
            };
        });

        // Ouvrir la modale de modification sur une note existante
        const editBtns = root.querySelectorAll('[data-action="edit-note"]');
        editBtns.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const el = btn as HTMLElement;
                const noteId = el.dataset.noteId ?? "";
                const ueIdx = parseInt(el.dataset.ueIndex ?? "-1", 10);
                const ue = this.semester.UEList[ueIdx];
                if (!noteId || !ue) return;

                const item = this.extractNotesForUE(ueIdx, ue).find(n => n.id === noteId);
                if (!item) return;

                const cleanRes = this.stripTrailingCoeff(item.resourceName);
                this.editingNote = {
                    id: item.id,
                    label: cleanRes ? `${cleanRes} · ${item.sectionName}` : item.sectionName,
                    originalGrade: item.originalGrade ?? item.grade,
                    currentGrade: item.grade,
                    isCustom: Boolean(item.isCustom),
                    sharedGroupId: item.sharedGroupId
                };
                this.isAddModalOpen = true;
                this.render();
            };
        });

        // Suppression d'une note custom (et de ses copies sur les autres UE partageant la ressource)
        const removeBtns = root.querySelectorAll('[data-action="remove-custom-note"]');
        removeBtns.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const noteId = (btn as HTMLElement).dataset.noteId;
                if (noteId) {
                    const target = this.customNotes.find(cn => cn.id === noteId);
                    const groupId = target?.sharedGroupId;
                    this.customNotes.forEach(cn => {
                        if (groupId ? cn.sharedGroupId === groupId : cn.id === noteId) {
                            this.disabledNoteIds.delete(cn.id);
                            this.editedNoteGrades.delete(cn.id);
                        }
                    });
                    this.customNotes = this.customNotes.filter(cn =>
                        groupId ? cn.sharedGroupId !== groupId : cn.id !== noteId
                    );
                    this.render();
                }
            };
        });

        // Ouvrir la modale d'ajout via le bouton flottant '+'
        const fabBtn = document.getElementById("oge-fab-add-note");
        if (fabBtn) {
            fabBtn.onclick = (e) => {
                e.stopPropagation();
                this.editingNote = null;
                this.addFormResource = "";
                this.addFormUEIndex = null;
                this.isAddModalOpen = true;
                this.render();
            };
        }

        // Ouvrir la modale d'ajout pré-remplie sur une ressource précise
        const addResBtns = root.querySelectorAll('[data-action="start-add-note-res"]');
        addResBtns.forEach(btn => {
            (btn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ueVal = parseInt((btn as HTMLElement).dataset.ue ?? "-1", 10);
                this.editingNote = null;
                this.addFormResource = (btn as HTMLElement).dataset.resName ?? "";
                this.addFormUEIndex = !isNaN(ueVal) && ueVal >= 0 ? ueVal : null;
                this.isAddModalOpen = true;
                this.render();
            };
        });

        // Logique de la modale (combobox, steppers -/+, validation)
        const backdrop = document.getElementById("oge-sim-modal-backdrop");
        if (backdrop) {
            backdrop.onclick = (e) => {
                if (e.target === backdrop) {
                    this.isAddModalOpen = false;
                    this.editingNote = null;
                    this.render();
                }
            };
        }

        const combobox = document.getElementById("oge-combobox");
        const resInput = document.getElementById("oge-sim-resource-input") as HTMLInputElement | null;
        const comboList = document.getElementById("oge-combobox-list");
        const comboToggle = document.getElementById("oge-combobox-toggle");
        if (backdrop && combobox && comboList) {
            const closeCombo = () => comboList.classList.remove("is-open");
            backdrop.addEventListener("pointerdown", (e) => {
                if (!combobox.contains(e.target as Node)) {
                    closeCombo();
                }
            }, true);
            backdrop.addEventListener("focusin", (e) => {
                if (!combobox.contains(e.target as Node)) {
                    closeCombo();
                }
            });
            backdrop.addEventListener("keydown", (e) => {
                if (e.key === "Escape" && comboList.classList.contains("is-open")) {
                    e.preventDefault();
                    e.stopPropagation();
                    closeCombo();
                }
            });
        }
        if (resInput && comboList) {
            const filterOptions = () => {
                const q = resInput.value.trim().toLowerCase();
                comboList.querySelectorAll<HTMLElement>(".oge-combobox-option").forEach(opt => {
                    const label = (opt.dataset.resOption ?? "").toLowerCase();
                    opt.style.display = !q || label.includes(q) ? "block" : "none";
                });
            };
            resInput.onfocus = () => {
                filterOptions();
                comboList.classList.add("is-open");
            };
            resInput.oninput = () => {
                filterOptions();
                comboList.classList.add("is-open");
            };
            if (comboToggle) {
                comboToggle.onclick = (e) => {
                    e.stopPropagation();
                    filterOptions();
                    comboList.classList.toggle("is-open");
                };
            }
            comboList.querySelectorAll<HTMLElement>(".oge-combobox-option").forEach(opt => {
                opt.onclick = (e) => {
                    e.stopPropagation();
                    resInput.value = opt.dataset.resOption ?? "";
                    comboList.classList.remove("is-open");
                };
            });
        }

        // Boutons '-' et '+' des steppers
        document.querySelectorAll<HTMLElement>("#oge-floating-layer .oge-stepper-btn").forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const targetId = btn.dataset.stepTarget ?? "";
                const delta = parseFloat(btn.dataset.step ?? "0");
                const input = document.getElementById(targetId) as HTMLInputElement | null;
                if (!input || isNaN(delta)) return;

                const current = parseFloat(input.value) || 0;
                const min = input.min !== "" ? parseFloat(input.min) : -Infinity;
                const baremeEl = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                const max = targetId === "oge-input-grade"
                    ? (parseFloat(baremeEl?.value ?? "20") || 20)
                    : (input.max !== "" ? parseFloat(input.max) : Infinity);
                const next = Math.min(max, Math.max(min, Math.round((current + delta) * 100) / 100));
                input.value = next.toString();
            };
        });

        // Confirmer l'ajout de note
        const confirmBtn = document.querySelector('#oge-floating-layer [data-action="confirm-add-note"]');
        if (confirmBtn) {
            (confirmBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const targetResName = resInput?.value.trim() || "Note Projetée";
                const gradeInput = document.getElementById("oge-input-grade") as HTMLInputElement | null;
                const baremeInput = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                const coeffInput = document.getElementById("oge-input-coeff") as HTMLInputElement | null;

                const rawGrade = gradeInput ? parseFloat(gradeInput.value) : 12;
                const bareme = baremeInput ? parseFloat(baremeInput.value) : 20;
                const rawCoeff = coeffInput ? parseFloat(coeffInput.value) : 1;
                const coeff = Math.min(40, Math.max(0.1, rawCoeff));
                const replicate = (document.getElementById("oge-input-replicate") as HTMLInputElement | null)?.checked ?? true;

                if (!isNaN(rawGrade) && !isNaN(bareme) && bareme > 0 && !isNaN(coeff) && coeff > 0) {
                    const clampedGrade = Math.min(20, Math.max(0, (rawGrade / bareme) * 20));
                    const targetKey = this.normalizeResourceKey(targetResName);
                    const groupId = `sim_grp_${++this.customNoteCounter}`;
                    let matchedCount = 0;

                    this.semester.UEList.forEach((ueItem, uIdx) => {
                        if (!replicate) {
                            if (this.addFormUEIndex !== null && uIdx !== this.addFormUEIndex) return;
                            if (this.addFormUEIndex === null && matchedCount > 0) return;
                        }
                        const saeCutoff = ueItem.SAEIndex;
                        ueItem.Ressources.forEach((rItem, rIdx) => {
                            const rName = this.getResourceDisplayName(uIdx, rIdx, "");
                            if (this.normalizeResourceKey(rName) === targetKey) {
                                matchedCount++;
                                const rPole: "ressources" | "sae" = rIdx >= saeCutoff ? "sae" : "ressources";
                                this.customNotes.push({
                                    id: `${groupId}_ue_${uIdx}_r_${rIdx}`,
                                    ueIndex: uIdx,
                                    resIndex: rIdx,
                                    secIndex: -1,
                                    pole: rPole,
                                    resourceName: rName,
                                    sectionName: "Note Projetée",
                                    grade: clampedGrade,
                                    noteCoeff: coeff,
                                    sectionCoeff: coeff,
                                    resourceCoeff: rItem.Coefficient > 0 ? rItem.Coefficient : 1,
                                    coefficient: coeff,
                                    isCustom: true,
                                    sharedGroupId: groupId
                                });
                            }
                        });
                    });

                    if (matchedCount === 0) {
                        const targetUeIdx = this.expandedUEIndex ?? 0;
                        this.customNotes.push({
                            id: `${groupId}_custom`,
                            ueIndex: targetUeIdx,
                            resIndex: -1,
                            secIndex: -1,
                            pole: "ressources",
                            resourceName: targetResName,
                            sectionName: "Note Projetée",
                            grade: clampedGrade,
                            noteCoeff: coeff,
                            sectionCoeff: coeff,
                            resourceCoeff: coeff,
                            coefficient: coeff,
                            isCustom: true,
                            sharedGroupId: groupId
                        });
                    }
                }

                this.isAddModalOpen = false;
                this.render();
            };
        }

        // Confirmer la modification d'une note existante
        const confirmEditBtn = document.querySelector('#oge-floating-layer [data-action="confirm-edit-note"]');
        if (confirmEditBtn) {
            (confirmEditBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                const ed = this.editingNote;
                const gradeInput = document.getElementById("oge-input-grade") as HTMLInputElement | null;
                const baremeInput = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                const rawGrade = gradeInput ? parseFloat(gradeInput.value) : NaN;
                const bareme = baremeInput ? parseFloat(baremeInput.value) : 20;

                if (ed && !isNaN(rawGrade) && !isNaN(bareme) && bareme > 0) {
                    const clampedGrade = Math.min(20, Math.max(0, (rawGrade / bareme) * 20));
                    if (ed.isCustom) {
                        this.customNotes.forEach(cn => {
                            if (ed.sharedGroupId ? cn.sharedGroupId === ed.sharedGroupId : cn.id === ed.id) {
                                cn.grade = clampedGrade;
                                this.editedNoteGrades.set(cn.id, clampedGrade);
                            }
                        });
                    } else if (!isNaN(ed.originalGrade) && Math.abs(clampedGrade - ed.originalGrade) < 0.005) {
                        this.editedNoteGrades.delete(ed.id);
                    } else {
                        this.editedNoteGrades.set(ed.id, clampedGrade);
                    }
                }

                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        // Rétablir une note modifiée à sa valeur d'origine
        const resetEditBtn = document.querySelector('#oge-floating-layer [data-action="reset-edit-note"]');
        if (resetEditBtn) {
            (resetEditBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                if (this.editingNote) {
                    this.editedNoteGrades.delete(this.editingNote.id);
                }
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        // Annuler l'ajout ou la modification
        const cancelBtn = document.querySelector('#oge-floating-layer [data-action="cancel-add-note"]');
        if (cancelBtn) {
            (cancelBtn as HTMLElement).onclick = (e) => {
                e.stopPropagation();
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        // Réinitialiser la simulation
        const resetBtn = document.getElementById("oge-reset-all-sim");
        if (resetBtn) {
            resetBtn.onclick = () => {
                this.disabledNoteIds.clear();
                this.editedNoteGrades.clear();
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
                    copyBtn.textContent = "Synthèse copiée";
                    setTimeout(() => {
                        if (copyBtn) copyBtn.textContent = "Copier la synthèse";
                    }, 2000);
                });
            };
        }

        // Basculer l'affichage Ressources / SAÉ dans une UE dépliée
        root.querySelectorAll<HTMLElement>('[data-action="switch-pole"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const pole = btn.dataset.pole;
                if (pole === "all" || pole === "ressources" || pole === "sae") {
                    this.poleViewMode = pole;
                    this.render();
                }
            };
        });

        // Naviguer vers un autre semestre depuis Max sans latence (cache local prioritaire)
        const semesterBtns = root.querySelectorAll('[data-action="switch-semester"]');
        semesterBtns.forEach(btn => {
            (btn as HTMLElement).onclick = () => {
                const tabIdx = parseInt((btn as HTMLElement).dataset.tabIndex ?? "-1", 10);
                this.switchToSemesterTab(tabIdx);
            };
        });
    }

    private switchToSemesterTab(tabIdx: number): void {
        if (isNaN(tabIdx) || tabIdx < 0) return;
        const tabTitle = this.store.Tabs[tabIdx]?.title;
        if (tabTitle) this.persistSelectedTabTitle(tabTitle);

        if (this.currentViewMode === "max") {
            const stored = this.store.getStoredByTabIndex(tabIdx);
            if (stored) {
                this.applyStoredSemester(tabIdx, stored);
                return;
            }
        }

        const tabLinks = document.querySelectorAll("#mainBilanForm .ui-tabmenuitem a");
        const targetLink = tabLinks[tabIdx] as HTMLElement | undefined;
        if (targetLink) {
            targetLink.click();
        }
    }

    private generateSummaryText(): string {
        const stats = this.computeGlobalStats();
        const avg = stats.semesterAvg;
        let summary = `Bilan Semestre OGE Parser Max\n`;
        summary += `Moyenne générale : ${!isNaN(avg) ? avg.toFixed(2) : "N/A"}/20 ${stats.isSimulated ? `(Simulée : ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)})` : ""}\n\n`;

        this.semester.UEList.forEach((ue, i) => {
            const uAvg = stats.ueAverages[i];
            summary += `- ${ue.Name || `UE ${i + 1}`} : ${!isNaN(uAvg) ? uAvg.toFixed(2) : "N/A"}/20\n`;
        });

        return summary;
    }
}
