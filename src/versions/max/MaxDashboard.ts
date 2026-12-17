/**
 * Contrôleur coordinateur du tableau de bord Max (principe S).
 * Délègue la simulation et les calculs à `SimulateurNotes`, le rendu HTML à
 * `RenduDashboardMax`, la validation BUT à `EvaluateurValidationBUT`, la persistance à
 * `IPreferencesStockage` et la synchronisation multi-semestres à `SemesterStore`.
 *
 * S'appuie sur le modèle `Semestre` issu de la rétro-ingénierie d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {Semestre} from "../../core/model/elements/Semestre";
import {IUECalculationStrategy} from "../../core/model/strategies/IUECalculationStrategy";
import {DonneesCompetenceSemestre, EvaluateurValidationBUT} from "../../core/model/validation/EvaluateurValidationBUT";
import {
    cleanText,
    formatCoeff,
    formaterLibellesSemestresCourts,
    inferCompetencyNumber,
    setHtmlContent,
    simplifierOngletsSemestresNatifs,
    simplifyUEName
} from "./DomUtils";
import {renderJourneySection} from "./JourneyRenderer";
import {extraireNomEtudiant, OgeShell} from "./OgeShell";
import {OgeTheme} from "./OgeTheme";
import {SemesterStore, StoredSemester} from "./SemesterStore";
import {
    HistoriqueMoyennes,
    PointTimelineEvolution,
    StatutEvolution
} from "./services/HistoriqueMoyennes";
import {
    AnalyseurStatistiquesJury,
    IAnalyseurStatistiquesJury
} from "./services/StatistiquesJury";
import {
    construireEmpreinteBilan,
    EntreeNoteSuivie,
    regrouperNouvellesNotes,
    SuiviNouvellesNotes
} from "./services/SuiviNouvellesNotes";
import {EditingNoteState, SimulateurNotes} from "./simulation/SimulateurNotes";
import {CLES_STOCKAGE, IPreferencesStockage} from "./storage/PreferencesStockage";
import {RenduDashboardMax, ViewMode} from "./views/RenduDashboardMax";
import {IRenduStatsJury, RenduStatsJury} from "./views/RenduStatsJury";
import {rendreTimelineEvolution} from "./views/RenduTimelineEvolution";

export type {ViewMode};
export type {NoteItem} from "./simulation/SimulateurNotes";

export interface DependancesDashboardMax {
    readonly strategie: IUECalculationStrategy;
    readonly evaluateur: EvaluateurValidationBUT;
    readonly store: SemesterStore;
    readonly shell: OgeShell;
    readonly preferences: IPreferencesStockage;
    readonly suiviNotes?: SuiviNouvellesNotes;
    readonly historiqueMoyennes?: HistoriqueMoyennes;
    readonly analyseurJury?: IAnalyseurStatistiquesJury;
    readonly renduStatsJury?: IRenduStatsJury;
}

/**
 * Orchestre l'affichage interactif, les événements utilisateur et la bascule
 * entre les vues Max / Origin / Basic sur `bilanEtu.xhtml`.
 */
export class MaxDashboard {
    private readonly ROOT_ID = "oge-max-root";
    private readonly simulateur: SimulateurNotes;
    private readonly rendu: RenduDashboardMax;
    private readonly evaluateur: EvaluateurValidationBUT;
    private readonly store: SemesterStore;
    private readonly shell: OgeShell;
    private readonly preferences: IPreferencesStockage;
    private readonly suiviNotes: SuiviNouvellesNotes;
    private readonly historiqueMoyennes: HistoriqueMoyennes;
    private readonly analyseurJury: IAnalyseurStatistiquesJury;

    private selectedTabIndex: number | null = null;
    private cachedJuryDate: string | null = null;
    private autoSyncScheduled: boolean = false;
    private currentViewMode: ViewMode = "max";

    private expandedUEIndex: number | null = null;
    private poleViewMode: "all" | "ressources" | "sae" = "all";
    private isSimulationMode: boolean = false;
    private isAddModalOpen: boolean = false;
    private addFormResource: string = "";
    private addFormUEIndex: number | null = null;
    private editingNote: EditingNoteState | null = null;
    private currentSeenScopeKey: string = "bilan:semestre-courant";
    private currentNewFingerprints: string[] = [];

    /**
     * Crée le tableau de bord Max avec toutes ses dépendances injectées (DIP).
     *
     * @param semester Semestre courant parsé depuis OGE.
     * @param dependances Dépendances métier, stockage et shell partagés.
     */
    public constructor(semester: Semestre, dependances: DependancesDashboardMax) {
        this.evaluateur = dependances.evaluateur;
        this.store = dependances.store;
        this.shell = dependances.shell;
        this.preferences = dependances.preferences;
        this.analyseurJury = dependances.analyseurJury ?? new AnalyseurStatistiquesJury();
        const renduStatsJury = dependances.renduStatsJury ?? new RenduStatsJury(this.analyseurJury);
        this.rendu = new RenduDashboardMax(renduStatsJury);
        this.suiviNotes = dependances.suiviNotes
            ?? new SuiviNouvellesNotes(this.preferences, () => extraireNomEtudiant(this.preferences));
        this.historiqueMoyennes = dependances.historiqueMoyennes
            ?? new HistoriqueMoyennes(this.preferences, () => extraireNomEtudiant(this.preferences));
        this.simulateur = new SimulateurNotes(semester, dependances.strategie);

        const saved = this.preferences.lireTexte(CLES_STOCKAGE.vueDashboard);
        if (saved === "raw" || saved === "max" || saved === "basic") {
            this.currentViewMode = saved;
        }

        this.init();
    }

    /** Met à jour le tableau de bord lorsqu'OGE recharge un semestre en AJAX */
    public Update(semester: Semestre): void {
        const hasChanged = this.simulateur.Semestre !== semester;
        if (hasChanged) {
            this.resetUiModalState();
        }
        this.simulateur.mettreAJourSemestre(semester, null, null, hasChanged);
        this.selectedTabIndex = null;
        this.cachedJuryDate = this.readJuryDateFromDom();
        this.store.ingestCurrentDom(semester);
        this.persistSelectedTabTitle(this.store.Tabs[this.store.ActiveIndex]?.title);
        this.render();
        this.applyViewMode(this.currentViewMode);
    }

    /** Bascule entre les modes Max, Origin (`raw`) et Basic */
    public applyViewMode(mode: ViewMode): void {
        this.currentViewMode = mode;
        this.preferences.ecrireTexte(CLES_STOCKAGE.vueDashboard, mode);

        const isMax = mode === "max";
        const root = document.getElementById(this.ROOT_ID);
        if (root) {
            root.style.display = isMax ? "block" : "none";
        }
        const floatingLayer = document.getElementById("oge-floating-layer");
        if (floatingLayer) {
            floatingLayer.style.display = isMax ? "" : "none";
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

        simplifierOngletsSemestresNatifs(document.getElementById("mainBilanForm"));
        this.updateHeaderControls();
    }

    private resetUiModalState(): void {
        this.expandedUEIndex = null;
        this.isSimulationMode = false;
        this.isAddModalOpen = false;
        this.addFormResource = "";
        this.addFormUEIndex = null;
        this.editingNote = null;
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
        this.shell.refreshMetadata();

        const mountTarget = this.getOverlayMountTarget();
        let root = document.getElementById(this.ROOT_ID);
        if (!root) {
            root = document.createElement("div");
            root.id = this.ROOT_ID;
            mountTarget.appendChild(root);
        }

        this.cachedJuryDate = this.readJuryDateFromDom();
        this.store.ingestCurrentDom(this.simulateur.Semestre);
        this.restoreSavedSemesterSelection();
        this.store.onChange(() => this.render());

        this.render();
        this.applyViewMode(this.currentViewMode);
        this.scheduleMissingSemestersSync();
    }

    private persistSelectedTabTitle(title?: string | null): void {
        if (title) {
            this.preferences.ecrireTexte(CLES_STOCKAGE.ongletSemestre, title);
        }
    }

    private restoreSavedSemesterSelection(): void {
        const savedTitle = this.preferences.lireTexte(CLES_STOCKAGE.ongletSemestre);
        if (!savedTitle) return;
        const targetTab = this.store.Tabs.find(t => t.title === savedTitle);
        if (!targetTab || targetTab.index === this.store.ActiveIndex) return;
        const stored = this.store.getStoredByTabIndex(targetTab.index);
        if (stored) {
            const reconstructed = this.store.reconstructSemester(stored);
            this.simulateur.mettreAJourSemestre(
                reconstructed.semester,
                reconstructed.resourceNames,
                reconstructed.sectionNames,
                false
            );
            this.selectedTabIndex = targetTab.index;
            this.cachedJuryDate = stored.juryDate ?? null;
        }
    }

    private scheduleMissingSemestersSync(): void {
        if (this.autoSyncScheduled) return;
        this.autoSyncScheduled = true;
        void this.store.syncSilently(false);
    }

    private applyStoredSemester(tabIdx: number, stored: StoredSemester): void {
        const reconstructed = this.store.reconstructSemester(stored);
        this.resetUiModalState();
        this.simulateur.mettreAJourSemestre(
            reconstructed.semester,
            reconstructed.resourceNames,
            reconstructed.sectionNames,
            true
        );
        this.selectedTabIndex = tabIdx;
        this.cachedJuryDate = stored.juryDate ?? null;
        this.render();
    }

    private updateHeaderControls(): void {
        this.shell.setRightControls(
            this.rendu.rendreControlesEntete(this.currentViewMode),
            (container) => {
                const btnMax = container.querySelector("#oge-view-btn-max") as HTMLElement | null;
                const btnRaw = container.querySelector("#oge-view-btn-raw") as HTMLElement | null;
                const btnBasic = container.querySelector("#oge-view-btn-basic") as HTMLElement | null;

                if (btnMax) btnMax.onclick = () => this.applyViewMode("max");
                if (btnRaw) btnRaw.onclick = () => this.applyViewMode("raw");
                if (btnBasic) btnBasic.onclick = () => this.applyViewMode("basic");
            }
        );
    }

    private render(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const hasSimulationData = this.isSimulationMode || this.simulateur.estSimule();
        const stats = hasSimulationData
            ? this.simulateur.calculerStatsGlobales()
            : this.simulateur.calculerStatsOfficielles();
        const formEl = document.getElementById("mainBilanForm");
        simplifierOngletsSemestresNatifs(formEl);

        const storeTabs = this.store.Tabs;
        const activeTabIdx = this.selectedTabIndex ?? this.store.ActiveIndex;
        const rawTabs = storeTabs.length > 0
            ? storeTabs.map((t) => ({
                index: t.index,
                fullLabel: t.title,
                isActive: t.index === activeTabIdx
            }))
            : Array.from(document.querySelectorAll("#mainBilanForm .ui-tabmenuitem")).map((li, index) => {
                const link = li.querySelector("a");
                const full = cleanText(link?.getAttribute("data-oge-full-label") || link?.getAttribute("title") || link?.textContent)
                    || `Semestre ${index + 1}`;
                return {
                    index,
                    fullLabel: full,
                    isActive: index === activeTabIdx
                };
            });
        const shortLabels = formaterLibellesSemestresCourts(rawTabs.map(t => t.fullLabel));
        const semesterTabs = rawTabs.map((t, i) => ({
            index: t.index,
            label: shortLabels[i] || t.fullLabel,
            fullLabel: t.fullLabel,
            isActive: t.isActive
        }));

        const juryDate = this.selectedTabIndex !== null
            ? this.cachedJuryDate
            : (this.readJuryDateFromDom() ?? this.cachedJuryDate);

        const activeTab = storeTabs[activeTabIdx];
        const activeTabTitle = activeTab?.title ?? semesterTabs.find(t => t.isActive)?.fullLabel ?? "";
        const activeSemNum = activeTab?.semester ?? null;

        const cleSemestre = activeTabTitle || "semestre-courant";
        const empreintesParNoteId = new Map<string, string>();
        const occurrencesEmpreinte = new Map<string, number>();
        const indexParUeCode = new Map<string, number>();
        this.simulateur.Semestre.UEList.forEach((ue, ueIdx) => {
            const rawUeNom = ue.Name || `UE ${ueIdx + 1}`;
            const ueNom = cleanText(ue.Name) || `UE ${ueIdx + 1}`;
            const codeMatch = ueNom.match(/UE\s*(\d+)\s*\.\s*(\d+)/i);
            const codeNormalise = codeMatch
                ? `UE${parseInt(codeMatch[1], 10)}.${inferCompetencyNumber(ueNom, ueIdx)}`
                : `UE${ueIdx + 1}`;
            indexParUeCode.set(codeNormalise, ueIdx);
            indexParUeCode.set(simplifyUEName(ueNom, ueIdx), ueIdx);
            indexParUeCode.set(ueNom, ueIdx);
            indexParUeCode.set(rawUeNom, ueIdx);
            const notesOfficielles = this.simulateur.extraireNotesPourUE(ueIdx, ue, false);
            for (const n of notesOfficielles) {
                if (n.isCustom) continue;
                const noteVal = n.originalGrade ?? n.grade;
                const baseEmpreinte = construireEmpreinteBilan(
                    rawUeNom,
                    n.resourceName,
                    n.sectionName,
                    noteVal,
                    n.coefficient
                );
                const occurrence = (occurrencesEmpreinte.get(baseEmpreinte) ?? 0) + 1;
                occurrencesEmpreinte.set(baseEmpreinte, occurrence);
                const empreinte = occurrence === 1 ? baseEmpreinte : `${baseEmpreinte}#${occurrence}`;
                empreintesParNoteId.set(n.id, empreinte);
            }
        });
        const actives = this.suiviNotes.obtenirNouvellesNotesActives(cleSemestre);
        const regroupees = regrouperNouvellesNotes(actives, indexParUeCode);
        const nouvellesNotes: EntreeNoteSuivie[] = regroupees.map((r) => {
            const cleanRes = this.simulateur.supprimerCoeffFinal(r.ressourceNom) || r.ressourceNom;
            const libelle = r.sectionNom && r.sectionNom !== r.ressourceNom
                ? `${cleanRes} · ${r.sectionNom}`
                : cleanRes;
            const noteTexte = r.estModifiee && r.ancienneNote !== null
                ? `${r.ancienneNote.toFixed(2)} → ${r.note.toFixed(2)}/20`
                : `${r.note.toFixed(2)}/20`;
            return {
                empreinte: r.empreintes[0] ?? r.cles[0] ?? r.cleMatiere,
                libelle,
                matiere: cleanRes,
                noteTexte,
                ueIndex: r.premierUeIndex >= 0 ? r.premierUeIndex : undefined,
                ues: r.ues,
                estModifiee: r.estModifiee,
                clesAcquittement: r.cles,
                cleMatiere: r.cleMatiere
            };
        });
        const ueNouvellesCounts = new Map<number, number>();
        for (const a of actives) {
            const ueIdx = indexParUeCode.get(a.ueCode)
                ?? (a.ueIndex >= 0 && a.ueIndex < this.simulateur.Semestre.UEList.length ? a.ueIndex : -1);
            if (ueIdx >= 0) {
                ueNouvellesCounts.set(ueIdx, (ueNouvellesCounts.get(ueIdx) ?? 0) + 1);
            }
        }
        const empreintesNouvelles = new Set<string>(actives.map(a => a.empreinte));
        this.currentSeenScopeKey = cleSemestre;
        this.currentNewFingerprints = actives.map(a => a.empreinte);

        const storedActif = this.store.getStoredByTabIndex(activeTabIdx)
            ?? (storeTabs.length === 0 ? Object.values(this.store.CachedSemesters)[0] ?? null : null);
        const syntheseJury = this.analyseurJury.construireSyntheseSemestre(storedActif);
        const ueAveragesEffectives = !hasSimulationData && syntheseJury
            ? stats.ueAverages.map((avg, idx) => syntheseJury.ues[idx]?.statsUE?.vous ?? avg)
            : stats.ueAverages;
        const semesterAvgEffective = !hasSimulationData && syntheseJury?.moyenneEtudiant !== null && syntheseJury?.moyenneEtudiant !== undefined
            ? syntheseJury.moyenneEtudiant
            : stats.semesterAvg;

        const journey = this.store.computeJourney(activeTabTitle ? {
            key: activeTabTitle,
            ueAverages: ueAveragesEffectives,
            semesterAvg: semesterAvgEffective
        } : undefined);

        const historiqueBUT1 = (activeSemNum === 3 || activeSemNum === 4)
            ? new Map(journey.years.find(y => y.year === 1)?.rows.map(r => [r.comp, r.rcue]) ?? [])
            : undefined;
        const autreSemNum = activeSemNum !== null && activeSemNum > 0
            ? (activeSemNum % 2 === 0 ? activeSemNum - 1 : activeSemNum + 1)
            : null;
        const autreSem = autreSemNum !== null ? journey.slots[autreSemNum - 1]?.sem : null;
        const competencesAutreSem = autreSem
            ? new Map(autreSem.ues.map(u => [u.comp, u.value]))
            : undefined;

        const competencesSem: DonneesCompetenceSemestre[] = this.simulateur.Semestre.UEList.map((ue, idx) => ({
            competence: inferCompetencyNumber(ue.Name || "", idx),
            moyenne: ueAveragesEffectives[idx]
        }));

        const evalSem = this.evaluateur.evaluerSemestreEnCours(
            activeSemNum,
            competencesSem,
            competencesAutreSem,
            historiqueBUT1
        );
        const ectsResult = this.evaluateur.calculerEctsValides(this.simulateur.Semestre.UEList, ueAveragesEffectives);
        const hasMissingTabs = storeTabs.some(t => !this.store.hasFullDetails(this.store.CachedSemesters[t.title]));

        const cleSemestreHistorique = activeTabTitle || "semestre-courant";
        const statsOfficiels = hasSimulationData
            ? this.simulateur.calculerStatsOfficielles()
            : stats;
        const evalSemOfficiel = hasSimulationData
            ? this.evaluateur.evaluerSemestreEnCours(
                activeSemNum,
                this.simulateur.Semestre.UEList.map((ue, idx) => ({
                    competence: inferCompetencyNumber(ue.Name || "", idx),
                    moyenne: syntheseJury?.ues[idx]?.statsUE?.vous ?? statsOfficiels.ueAverages[idx]
                })),
                competencesAutreSem,
                historiqueBUT1
            )
            : evalSem;

        const moyenneSnapshot = syntheseJury?.moyenneEtudiant ?? statsOfficiels.semesterAvg;
        if (moyenneSnapshot !== null) {
            this.historiqueMoyennes.enregistrerSnapshot(cleSemestreHistorique, {
                timestampMs: Date.now(),
                moyenne: moyenneSnapshot,
                statut: evalSemOfficiel.statut,
                libelle: "Relevé du bilan"
            });
        }

        const pointsTimelineBruts = this.historiqueMoyennes.construireTimeline(
            cleSemestreHistorique,
            (moyenne): StatutEvolution => (
                moyenne >= 10 ? "valide" : (moyenne >= 8 ? "passe" : "invalide")
            )
        );
        const timelinePoints: PointTimelineEvolution[] = pointsTimelineBruts.map((pt, index) => (
            index === pointsTimelineBruts.length - 1 && evalSemOfficiel.statut === "bloque"
                ? {...pt, statut: "bloque", estBloque: true}
                : pt
        ));
        const timelineModalHtml = rendreTimelineEvolution(timelinePoints, {repliable: false, compact: true});

        this.shell.setStatsProvider(
            () => renderJourneySection(journey, storeTabs, activeTabIdx, this.store.IsSyncing, hasMissingTabs, timelineModalHtml),
            (modalBody) => {
                modalBody.querySelectorAll<HTMLElement>('[data-action="switch-semester"]').forEach(btn => {
                    btn.onclick = () => {
                        const tabIdx = parseInt(btn.dataset.tabIndex ?? "-1", 10);
                        this.shell.closeStats();
                        this.switchToSemesterTab(tabIdx);
                    };
                });
                const syncMissingBtn = modalBody.querySelector('[data-action="sync-missing"]') as HTMLElement | null;
                if (syncMissingBtn) {
                    syncMissingBtn.onclick = () => void this.store.syncSilently(false);
                }
            }
        );

        this.shell.setSemesterControls(
            this.rendu.rendreSelecteurSemestres(semesterTabs),
            (container) => {
                container.querySelectorAll<HTMLElement>('[data-action="switch-semester"]').forEach(btn => {
                    btn.onclick = () => {
                        const tabIdx = parseInt(btn.dataset.tabIndex ?? "-1", 10);
                        this.switchToSemesterTab(tabIdx);
                    };
                });
            }
        );

        setHtmlContent(root, this.rendu.rendreDashboard({
            simulateur: this.simulateur,
            stats,
            evalSem,
            ectsResult,
            tabs: semesterTabs,
            activeSemNum,
            expandedUEIndex: this.expandedUEIndex,
            poleViewMode: this.poleViewMode,
            juryDate,
            isSimulationMode: this.isSimulationMode,
            nouvellesNotes,
            empreintesParNoteId,
            empreintesNouvelles,
            ueNouvellesCounts,
            syntheseJury
        }));

        this.renderFloatingLayer();
        this.formatOriginCoeffs();
        this.ensureOriginFooter();
        this.bindEvents(root);
    }

    private renderFloatingLayer(): void {
        let layer = document.getElementById("oge-floating-layer");
        if (!layer) {
            layer = document.createElement("div");
            layer.id = "oge-floating-layer";
            this.getOverlayMountTarget().appendChild(layer);
        }

        setHtmlContent(
            layer,
            this.rendu.rendreCoucheFlottante(
                this.simulateur,
                this.isAddModalOpen,
                this.editingNote,
                this.addFormResource,
                this.isSimulationMode
            )
        );
    }

    private formatOriginCoeffs(): void {
        const subs = document.querySelectorAll(
            "#mainBilanForm table tbody tr:not(.cell_BUT_RESSOURCE, .cell_BUT_SAE) > td:first-child > div:not(:first-child) sub"
        );
        subs.forEach(sub => {
            const raw = sub.textContent ?? "";
            const num = parseFloat(raw.replace(/[()]/g, "").replace(",", ".").trim());
            if (Number.isFinite(num) && num > 0) {
                sub.setAttribute("data-oge-coeff", `x${formatCoeff(num)}`);
            }
        });
    }

    private ensureOriginFooter(): void {
        const formEl = document.getElementById("mainBilanForm");
        if (formEl && !document.getElementById("oge-origin-footer")) {
            const footer = document.createElement("div");
            footer.id = "oge-origin-footer";
            footer.className = "oge-origin-credit-footer";
            footer.textContent = "OGE Parser — Projet original par Helix (helix7090) · Développé par Joachim (FreezWRLD)";
            formEl.appendChild(footer);
        }
    }

    private bindEvents(root: HTMLElement): void {
        this.bindMainEvents(root);
        this.bindModalEvents();
    }

    private bindMainEvents(root: HTMLElement): void {
        root.querySelectorAll<HTMLElement>('[data-action="toggle-ue"]').forEach(btn => {
            const activer = (e: Event) => {
                e.stopPropagation();
                const ueIdx = parseInt(btn.dataset.ueIndex ?? "-1", 10);
                this.expandedUEIndex = this.expandedUEIndex === ueIdx ? null : ueIdx;
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
            btn.onclick = activer;
            btn.onkeydown = (e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    activer(e);
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="jump-to-ue"]').forEach(rect => {
            rect.onclick = (e) => {
                e.stopPropagation();
                const ueIdx = parseInt(rect.dataset.ueIndex ?? "-1", 10);
                if (Number.isFinite(ueIdx) && ueIdx >= 0) {
                    this.expandedUEIndex = ueIdx;
                    this.isAddModalOpen = false;
                    this.editingNote = null;
                    this.render();
                    const card = document.querySelector(`#oge-max-root .oge-ue-card[data-ue-index="${ueIdx}"]`);
                    card?.scrollIntoView({behavior: "smooth", block: "start"});
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="toggle-note"]').forEach(row => {
            const basculer = (e: Event) => {
                if (!this.isSimulationMode) return;
                const target = e.target as HTMLElement;
                const cliqueActionInterne = Boolean(target.closest('[data-action="remove-custom-note"], [data-action="edit-note"], button'));
                const noteId = row.dataset.noteId;
                if (!cliqueActionInterne && noteId) {
                    this.simulateur.basculerNote(noteId);
                    this.render();
                }
            };
            row.onclick = basculer;
            row.onkeydown = (e) => {
                if (!this.isSimulationMode) return;
                if (e.key === "Enter" || e.key === " ") {
                    const target = e.target as HTMLElement;
                    if (!target.closest("button")) {
                        e.preventDefault();
                        basculer(e);
                    }
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="edit-note"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                if (!this.isSimulationMode) return;
                const noteId = btn.dataset.noteId ?? "";
                const ueIdx = parseInt(btn.dataset.ueIndex ?? "-1", 10);
                const ue = this.simulateur.Semestre.UEList[ueIdx];
                const item = noteId && ue
                    ? this.simulateur.extraireNotesPourUE(ueIdx, ue).find(n => n.id === noteId)
                    : undefined;
                if (item) {
                    const cleanRes = this.simulateur.supprimerCoeffFinal(item.resourceName);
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
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="remove-custom-note"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                if (!this.isSimulationMode) return;
                const noteId = btn.dataset.noteId;
                if (noteId) {
                    this.simulateur.supprimerNotePersonnalisee(noteId);
                    this.render();
                }
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="start-add-note-res"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                if (!this.isSimulationMode) return;
                const ueVal = parseInt(btn.dataset.ue ?? "-1", 10);
                this.editingNote = null;
                this.addFormResource = btn.dataset.resName ?? "";
                this.addFormUEIndex = Number.isFinite(ueVal) && ueVal >= 0 ? ueVal : null;
                this.isAddModalOpen = true;
                this.render();
            };
        });

        const openAddToolbarBtn = document.getElementById("oge-sim-open-add");
        if (openAddToolbarBtn) {
            openAddToolbarBtn.onclick = () => {
                this.isSimulationMode = true;
                this.editingNote = null;
                this.addFormResource = "";
                this.addFormUEIndex = null;
                this.isAddModalOpen = true;
                this.render();
            };
        }

        const exitSimBtn = document.getElementById("oge-exit-sim-mode");
        if (exitSimBtn) {
            exitSimBtn.onclick = () => {
                this.isSimulationMode = false;
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        const resetBtn = document.getElementById("oge-reset-all-sim");
        if (resetBtn) {
            resetBtn.onclick = () => {
                this.simulateur.reinitialiserTout();
                this.isSimulationMode = false;
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        const copyBtn = document.getElementById("oge-copy-synthesis");
        if (copyBtn) {
            copyBtn.onclick = () => {
                const text = this.simulateur.genererTexteSynthese(this.isSimulationMode || this.simulateur.estSimule());
                navigator.clipboard.writeText(text).then(() => {
                    copyBtn.textContent = "Synthèse copiée";
                    setTimeout(() => {
                        if (copyBtn) copyBtn.textContent = "Copier la synthèse";
                    }, 2000);
                });
            };
        }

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

        root.querySelectorAll<HTMLElement>('[data-action="mark-note-seen"]').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const rawCles = btn.dataset.cles ?? "";
                const cles = rawCles
                    ? rawCles.split(";;").map(c => c.trim()).filter(Boolean)
                    : (btn.dataset.empreinte ? [btn.dataset.empreinte] : []);
                if (cles.length === 0) return;
                this.suiviNotes.marquerNotesActivesVues(this.currentSeenScopeKey, cles);
                this.render();
            };
        });

        const markAllSeenBtn = root.querySelector('[data-action="mark-all-notes-seen"]') as HTMLElement | null;
        if (markAllSeenBtn) {
            markAllSeenBtn.onclick = (e) => {
                e.stopPropagation();
                this.suiviNotes.marquerSemestreToutVu(this.currentSeenScopeKey, this.currentNewFingerprints);
                this.render();
            };
        }
    }

    private bindModalEvents(): void {
        const fabResetBtn = document.getElementById("oge-fab-reset-sim");
        if (fabResetBtn) {
            fabResetBtn.onclick = (e) => {
                e.stopPropagation();
                this.simulateur.reinitialiserTout();
                this.isSimulationMode = false;
                this.editingNote = null;
                this.isAddModalOpen = false;
                this.render();
            };
        }

        const fabBtn = document.getElementById("oge-fab-add-note");
        if (fabBtn) {
            fabBtn.onclick = (e) => {
                e.stopPropagation();
                this.isSimulationMode = !this.isSimulationMode;
                this.editingNote = null;
                this.isAddModalOpen = false;
                this.render();
            };
        }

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
                if (!combobox.contains(e.target as Node)) closeCombo();
            }, true);
            backdrop.addEventListener("focusin", (e) => {
                if (!combobox.contains(e.target as Node)) closeCombo();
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

        document.querySelectorAll<HTMLElement>("#oge-floating-layer .oge-stepper-btn").forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const targetId = btn.dataset.stepTarget ?? "";
                const delta = parseFloat(btn.dataset.step ?? "0");
                const input = document.getElementById(targetId) as HTMLInputElement | null;
                if (input && Number.isFinite(delta)) {
                    const current = parseFloat(input.value) || 0;
                    const min = input.min !== "" ? parseFloat(input.min) : -Infinity;
                    const baremeEl = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                    const max = targetId === "oge-input-grade"
                        ? (parseFloat(baremeEl?.value ?? "20") || 20)
                        : (input.max !== "" ? parseFloat(input.max) : Infinity);
                    const next = Math.min(max, Math.max(min, Math.round((current + delta) * 100) / 100));
                    input.value = next.toString();
                }
            };
        });

        const confirmBtn = document.querySelector('#oge-floating-layer [data-action="confirm-add-note"]') as HTMLElement | null;
        if (confirmBtn) {
            confirmBtn.onclick = (e) => {
                e.stopPropagation();
                const gradeInput = document.getElementById("oge-input-grade") as HTMLInputElement | null;
                const baremeInput = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                const coeffInput = document.getElementById("oge-input-coeff") as HTMLInputElement | null;
                const replicate = (document.getElementById("oge-input-replicate") as HTMLInputElement | null)?.checked ?? true;

                this.simulateur.ajouterNotePersonnalisee({
                    nomRessource: resInput?.value ?? "",
                    noteBrute: gradeInput ? parseFloat(gradeInput.value) : 12,
                    bareme: baremeInput ? parseFloat(baremeInput.value) : 20,
                    coefficient: coeffInput ? parseFloat(coeffInput.value) : 1,
                    repliquer: replicate,
                    ueIndexCible: this.addFormUEIndex,
                    ueIndexFallback: this.expandedUEIndex
                });
                this.isAddModalOpen = false;
                this.render();
            };
        }

        const confirmEditBtn = document.querySelector('#oge-floating-layer [data-action="confirm-edit-note"]') as HTMLElement | null;
        if (confirmEditBtn) {
            confirmEditBtn.onclick = (e) => {
                e.stopPropagation();
                const ed = this.editingNote;
                const gradeInput = document.getElementById("oge-input-grade") as HTMLInputElement | null;
                const baremeInput = document.getElementById("oge-input-bareme") as HTMLInputElement | null;
                const parsedGrade = gradeInput ? parseFloat(gradeInput.value) : null;
                const rawGrade = parsedGrade !== null && Number.isFinite(parsedGrade) ? parsedGrade : null;
                const bareme = baremeInput ? parseFloat(baremeInput.value) : 20;

                if (ed) {
                    this.simulateur.modifierNote(ed, rawGrade, bareme);
                }

                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        const resetEditBtn = document.querySelector('#oge-floating-layer [data-action="reset-edit-note"]') as HTMLElement | null;
        if (resetEditBtn) {
            resetEditBtn.onclick = (e) => {
                e.stopPropagation();
                if (this.editingNote) {
                    this.simulateur.reinitialiserNote(this.editingNote.id);
                }
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }

        const cancelBtn = document.querySelector('#oge-floating-layer [data-action="cancel-add-note"]') as HTMLElement | null;
        if (cancelBtn) {
            cancelBtn.onclick = (e) => {
                e.stopPropagation();
                this.isAddModalOpen = false;
                this.editingNote = null;
                this.render();
            };
        }
    }

    private switchToSemesterTab(tabIdx: number): void {
        if (Number.isFinite(tabIdx) && tabIdx >= 0) {
            const tabTitle = this.store.Tabs[tabIdx]?.title;
            if (tabTitle) {
                this.persistSelectedTabTitle(tabTitle);
            }

            let switchedFromCache = false;
            if (this.currentViewMode === "max") {
                const stored = this.store.getStoredByTabIndex(tabIdx);
                if (stored) {
                    this.applyStoredSemester(tabIdx, stored);
                    switchedFromCache = true;
                }
            }

            if (!switchedFromCache) {
                const tabLinks = document.querySelectorAll("#mainBilanForm .ui-tabmenuitem a");
                const targetLink = tabLinks[tabIdx] as HTMLElement | undefined;
                if (targetLink) {
                    targetLink.click();
                }
            }
        }
    }
}
