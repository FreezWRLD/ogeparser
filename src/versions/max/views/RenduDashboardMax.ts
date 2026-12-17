/**
 * Générateur de vues HTML pour le tableau de bord Max (principe S).
 * Ne réalise aucune logique métier ni appel réseau et délègue les calculs à `SimulateurNotes`.
 * Échappe systématiquement les données extraites d'OGE et les saisies utilisateur via
 * `escapeHtml` afin de prévenir toute faille XSS.
 *
 * Réutilise `DOMElementBuilder.GetColor` (classification `Green`/`Orange`/`Red`/`Black`)
 * issu de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {UE} from "../../../core/model/elements/UE";
import {ResultatECTS, ResultatValidationSemestre} from "../../../core/model/validation/EvaluateurValidationBUT";
import {INFO_COMPETENCE_TERMINALE_BUT2, REGLES_BUT_PAR_DEFAUT} from "../../../core/model/validation/ReglesValidationBUT";
import {DOMElementBuilder} from "../../../core/view/DOMElementBuilder";
import {escapeHtml, formatCoeff, inferCompetencyNumber, OngletSemestreCourt, rendreSelecteurSemestresHtml, simplifyUEName} from "../DomUtils";
import {SimulateurNotes, StatsGlobalesSimulees, EditingNoteState, NoteItem} from "../simulation/SimulateurNotes";
import {SyntheseJurySemestre, SyntheseJuryUE} from "../services/StatistiquesJury";
import {EntreeNoteSuivie} from "../services/SuiviNouvellesNotes";
import {IRenduStatsJury, RenduStatsJury} from "./RenduStatsJury";

/** Mode d'affichage disponible dans l'en-tête du tableau de bord */
export type ViewMode = "max" | "raw" | "basic";

/** Descripteur d'onglet de semestre prêt pour le rendu */
export type OngletSemestreRendu = OngletSemestreCourt;

/** Données consolidées nécessaires au rendu du tableau de bord */
export interface DonneesRenduDashboard {
    readonly simulateur: SimulateurNotes;
    readonly stats: StatsGlobalesSimulees;
    readonly evalSem: ResultatValidationSemestre;
    readonly ectsResult: ResultatECTS | null;
    readonly tabs: readonly OngletSemestreRendu[];
    readonly activeSemNum: number | null;
    readonly expandedUEIndex: number | null;
    readonly poleViewMode: "all" | "ressources" | "sae";
    readonly juryDate: string | null;
    readonly isSimulationMode?: boolean;
    readonly nouvellesNotes?: readonly EntreeNoteSuivie[];
    readonly ueNouvellesCounts?: ReadonlyMap<number, number>;
    readonly empreintesParNoteId?: ReadonlyMap<string, string>;
    readonly empreintesNouvelles?: ReadonlySet<string>;
    readonly syntheseJury?: SyntheseJurySemestre | null;
}

const COMPETENCES_TERMINALES_BUT2 = REGLES_BUT_PAR_DEFAUT.competencesTerminalesParAnnee.get(2) ?? new Set<number>();

/**
 * Produit les fragments HTML du tableau de bord Max et de sa couche modale.
 */
export class RenduDashboardMax {
    private readonly renduStatsJury: IRenduStatsJury;

    /**
     * Crée le moteur de rendu du tableau de bord avec son moteur de statistiques jury injecté (DIP).
     *
     * @param renduStatsJury Moteur dédié au rendu des statistiques officielles des semestres passés.
     */
    public constructor(renduStatsJury: IRenduStatsJury = new RenduStatsJury()) {
        this.renduStatsJury = renduStatsJury;
    }

    /**
     * Génère le sélecteur de vue (`Max` / `Origin` / `Basic`) affiché dans la barre supérieure.
     */
    public rendreControlesEntete(currentViewMode: ViewMode): string {
        return `
            <div class="oge-header-view-selector" role="group" aria-label="Mode d'affichage">
                <button id="oge-view-btn-max" class="oge-header-view-btn ${currentViewMode === "max" ? "is-active" : ""}" type="button" aria-pressed="${currentViewMode === "max"}">
                    <span>Max</span>
                </button>
                <button id="oge-view-btn-raw" class="oge-header-view-btn ${currentViewMode === "raw" ? "is-active" : ""}" type="button" aria-pressed="${currentViewMode === "raw"}">
                    <span>Origin</span>
                </button>
                <button id="oge-view-btn-basic" class="oge-header-view-btn ${currentViewMode === "basic" ? "is-active" : ""}" type="button" aria-pressed="${currentViewMode === "basic"}">
                    <span>Basic</span>
                </button>
            </div>
        `;
    }

    /**
     * Génère le sélecteur de semestres compact destiné à la barre de contrôle supérieure.
     */
    public rendreSelecteurSemestres(tabs: readonly OngletSemestreRendu[]): string {
        return rendreSelecteurSemestresHtml(tabs, "switch-semester");
    }

    /**
     * Génère le HTML principal du tableau de bord Max pour un semestre donné.
     */
    public rendreDashboard(donnees: DonneesRenduDashboard): string {
        const {
            simulateur,
            stats,
            evalSem,
            ectsResult,
            activeSemNum,
            expandedUEIndex,
            poleViewMode,
            juryDate,
            isSimulationMode = false,
            nouvellesNotes = [],
            empreintesParNoteId = new Map<string, string>(),
            empreintesNouvelles = new Set<string>(),
            syntheseJury = null
        } = donnees;

        const ueNouvellesCounts = new Map<number, number>(donnees.ueNouvellesCounts ?? []);
        if (ueNouvellesCounts.size === 0) {
            for (const nn of nouvellesNotes) {
                if (typeof nn.ueIndex === "number") {
                    ueNouvellesCounts.set(nn.ueIndex, (ueNouvellesCounts.get(nn.ueIndex) ?? 0) + 1);
                }
            }
        }

        const hasSimulatedChanges = simulateur.estSimule();
        const showSimulationData = isSimulationMode || hasSimulatedChanges;
        const avg = !showSimulationData && syntheseJury?.moyenneEtudiant !== null && syntheseJury?.moyenneEtudiant !== undefined
            ? syntheseJury.moyenneEtudiant
            : stats.semesterAvg;
        const avgDisplay = avg !== null ? avg.toFixed(2) : "N/A";
        const avgColor = DOMElementBuilder.GetColor(avg);
        const globalCCDisplay = stats.globalCCAvg !== null ? stats.globalCCAvg.toFixed(2) : "N/A";
        const globalCCColor = DOMElementBuilder.GetColor(stats.globalCCAvg);
        const globalSAEDisplay = stats.globalSAEAvg !== null ? stats.globalSAEAvg.toFixed(2) : "N/A";
        const globalSAEColor = DOMElementBuilder.GetColor(stats.globalSAEAvg);
        const statusLabel = escapeHtml(evalSem.libelle);
        const statusClass = evalSem.statut === "bloque"
            ? "is-blocked"
            : (evalSem.statut === "valide" ? "is-valid" : (evalSem.statut === "passe" ? "is-pass" : "is-invalid"));
        const statusTooltip = escapeHtml(evalSem.infobulle);
        const publishedNotesCount = showSimulationData
            ? simulateur.compterNotesPubliees()
            : simulateur.compterNotesOfficielles();

        return `
            <main class="oge-dashboard${showSimulationData ? " is-simulation-mode" : ""}" aria-label="Tableau de bord des notes">
                <h1 class="oge-sr-only">Bilan des notes OGE</h1>
                <div class="oge-dashboard-body">
                    ${nouvellesNotes.length > 0 ? `
                        <div class="oge-new-notes-bar" role="region" aria-label="Nouvelles notes détectées">
                            <span class="oge-new-notes-label">Nouvelles notes (${nouvellesNotes.length})</span>
                            <div class="oge-new-notes-pills">
                                ${nouvellesNotes.map(nn => {
                                    const clesAttr = nn.clesAcquittement?.length ? nn.clesAcquittement.join(";;") : nn.empreinte;
                                    const ueTags = nn.ues && nn.ues.length > 0
                                        ? `<span class="oge-new-ue-tags">${escapeHtml(nn.ues.join(", "))}</span>`
                                        : "";
                                    const modTag = nn.estModifiee
                                        ? `<span class="oge-new-mod-tag">Modifiée</span>`
                                        : "";
                                    return `
                                        <div class="oge-new-note-item">
                                            <button type="button" class="oge-new-note-pill" data-action="jump-to-ue" data-ue-index="${nn.ueIndex ?? 0}" title="${escapeHtml(`${nn.matiere} · ${nn.libelle} (${nn.noteTexte})`)}">
                                                <span class="oge-new-dot" aria-hidden="true"></span>
                                                ${ueTags}
                                                <span>${escapeHtml(nn.matiere)} · ${escapeHtml(nn.noteTexte)}</span>
                                                ${modTag}
                                            </button>
                                            <button type="button" class="oge-mark-seen-btn" data-action="mark-note-seen" data-empreinte="${escapeHtml(nn.empreinte)}" data-cles="${escapeHtml(clesAttr)}" title="Marquer cette note comme vue" aria-label="Marquer ${escapeHtml(nn.libelle)} comme vue">Vu</button>
                                        </div>
                                    `;
                                }).join("")}
                            </div>
                            <button type="button" class="oge-mark-all-seen-btn" data-action="mark-all-notes-seen">
                                Tout marquer comme vu
                            </button>
                        </div>
                    ` : ""}

                    ${isSimulationMode ? `
                        <div class="oge-sim-toolbar" role="region" aria-label="Barre du mode simulation">
                            <span class="oge-sim-toolbar-badge">Mode simulation</span>
                            <div class="oge-sim-toolbar-actions">
                                <button id="oge-sim-open-add" class="oge-sim-toolbar-btn is-primary" type="button">+ Ajouter une note</button>
                                ${stats.isSimulated ? `
                                    <button id="oge-reset-all-sim" class="oge-reset-sim-btn" type="button" title="Annuler toutes les notes ajoutées, modifiées ou désactivées">
                                        Réinitialiser
                                    </button>
                                ` : ""}
                                <button id="oge-exit-sim-mode" class="oge-sim-toolbar-btn" type="button">${stats.isSimulated ? "Masquer l'édition" : "Quitter la simulation"}</button>
                            </div>
                        </div>
                    ` : ""}

                    <div class="oge-hero-card">
                        <div class="oge-hero-top-row">
                            <div class="oge-hero-numbers">
                                <span class="oge-hero-avg ${avgColor}">${avgDisplay}</span>
                                <span class="oge-hero-scale">/ 20</span>
                                ${showSimulationData && stats.isSimulated ? `
                                    <span class="oge-hero-sim-badge" title="Impact de la simulation sur la moyenne générale">
                                        ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)}
                                    </span>
                                ` : ""}
                            </div>

                            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                                <div class="oge-hero-status ${statusClass}" title="${statusTooltip}">
                                    <span>${statusLabel}</span>
                                </div>
                            </div>
                        </div>

                        <div class="oge-hero-poles-subtitle">
                            <span class="oge-hero-pole-item" title="Moyenne globale de l'ensemble des ressources du semestre (hors SAÉ)">Ressources : <b class="${globalCCColor}">${globalCCDisplay}</b></span>
                            <span class="oge-hero-pole-item" title="Moyenne globale de l'ensemble des SAÉ du semestre">SAÉ : <b class="${globalSAEColor}">${globalSAEDisplay}</b></span>
                        </div>

                        ${syntheseJury ? this.renduStatsJury.rendreResumeHero(syntheseJury) : ""}

                        <div class="oge-hero-meta">
                            <div class="oge-hero-meta-stats">
                                ${ectsResult !== null
                                    ? `<span class="oge-hero-ects" title="Crédits ECTS acquis sur ce semestre">ECTS : <b>${ectsResult.acquis} / ${ectsResult.total}</b></span>`
                                    : ""}
                                <p class="oge-hero-notes-line" title="Nombre total d'évaluations publiées dans ce semestre">Notes publiées : <b>${publishedNotesCount}</b></p>
                            </div>
                            <div class="oge-ue-rect-list" role="group" aria-label="Statut des UE">
                                ${simulateur.Semestre.UEList.map((ue, idx) => {
                                    const synthUE = syntheseJury?.ues[idx] ?? null;
                                    const uAvg = !showSimulationData && synthUE?.statsUE?.vous !== null && synthUE?.statsUE?.vous !== undefined
                                        ? synthUE.statsUE.vous
                                        : stats.ueAverages[idx];
                                    const compNum = inferCompetencyNumber(ue.Name || "", idx);
                                    const uColor = evalSem.competencesBloquees.has(compNum) ? "Violet" : DOMElementBuilder.GetColor(uAvg);
                                    const shortName = simplifyUEName(ue.Name, idx);
                                    const label = escapeHtml(`${shortName} : ${uAvg !== null ? uAvg.toFixed(2) : "N/A"}`);
                                    return `<button type="button" class="oge-ue-rect ${uColor}" data-action="jump-to-ue" data-ue-index="${idx}" title="${label}" aria-label="${label}"></button>`;
                                }).join("")}
                            </div>
                        </div>
                    </div>

                    <div class="oge-ue-list">
                        ${simulateur.Semestre.UEList.map((ue, idx) => {
                            const isExpanded = expandedUEIndex === idx;
                            const syntheseUE = syntheseJury?.ues[idx] ?? null;
                            const uAvg = !showSimulationData && syntheseUE?.statsUE?.vous !== null && syntheseUE?.statsUE?.vous !== undefined
                                ? syntheseUE.statsUE.vous
                                : stats.ueAverages[idx];
                            const fullUEName = ue.Name || `UE ${idx + 1}`;
                            const compNum = inferCompetencyNumber(fullUEName, idx);
                            const blockedReason = evalSem.competencesBloquees.get(compNum) ?? null;
                            const isBlockedUE = blockedReason !== null;
                            const uColor = isBlockedUE ? "Violet" : DOMElementBuilder.GetColor(uAvg);
                            const ccAvg = !showSimulationData && syntheseUE?.statsPoleCC?.vous !== null && syntheseUE?.statsPoleCC?.vous !== undefined
                                ? syntheseUE.statsPoleCC.vous
                                : stats.ccAverages[idx];
                            const saeAvg = !showSimulationData && syntheseUE?.statsPoleSAE?.vous !== null && syntheseUE?.statsPoleSAE?.vous !== undefined
                                ? syntheseUE.statsPoleSAE.vous
                                : stats.saeAverages[idx];
                            const shortUEName = simplifyUEName(ue.Name, idx);
                            const pct = uAvg !== null ? Math.min(100, Math.max(0, (uAvg / 20) * 100)) : 0;
                            const fillColor = isBlockedUE
                                ? "#a855f7"
                                : (uAvg !== null && uAvg >= 10
                                    ? "var(--oge-color-valid)"
                                    : (uAvg !== null && uAvg >= 8 ? "var(--oge-color-warning)" : "var(--oge-color-danger)"));

                            const isBlockingBut2 = (activeSemNum === 3 || activeSemNum === 4) && COMPETENCES_TERMINALES_BUT2.has(compNum);
                            const ueCardTitle = blockedReason
                                ? `${fullUEName} — ${blockedReason}`
                                : (isBlockingBut2 ? `${fullUEName} — ${INFO_COMPETENCE_TERMINALE_BUT2}` : fullUEName);
                            const blockedTagTooltip = escapeHtml(blockedReason ?? INFO_COMPETENCE_TERMINALE_BUT2);
                            const poleCCCoeff = ue.Details.PoleCCCoeff ?? 60;
                            const poleSAECoeff = ue.Details.PoleSAECoeff ?? 40;
                            const totalPoles = poleCCCoeff + poleSAECoeff;
                            const pctCC = totalPoles > 0 ? Math.round((poleCCCoeff / totalPoles) * 100) : 60;
                            const pctSAE = totalPoles > 0 ? Math.max(0, 100 - pctCC) : 40;
                            const ccColor = DOMElementBuilder.GetColor(ccAvg);
                            const saeColor = DOMElementBuilder.GetColor(saeAvg);
                            const newCountInUE = ueNouvellesCounts.get(idx) ?? 0;
                            const ueAdjStar = !showSimulationData && syntheseUE?.statsUE?.estAjustee
                                ? `<span class="oge-jury-adj-star" title="Moyenne officielle ajustée par le jury">*</span>`
                                : "";
                            const badgeRangCC = this.renduStatsJury.rendreBadgeRangCompact(
                                syntheseUE?.statsPoleCC?.rang ?? null,
                                "Pôle Ressources"
                            );
                            const badgeRangSAE = this.renduStatsJury.rendreBadgeRangCompact(
                                syntheseUE?.statsPoleSAE?.rang ?? null,
                                "Pôle SAÉ"
                            );

                            return `
                                <div class="oge-ue-card ${isExpanded ? "is-expanded" : ""} ${isBlockedUE ? "is-blocked" : ""}" data-ue-index="${idx}" data-comp="${compNum}">
                                    <div class="oge-ue-header" data-action="toggle-ue" data-ue-index="${idx}" role="button" tabindex="0" aria-expanded="${isExpanded}" aria-label="${escapeHtml(`${shortUEName} : ${uAvg !== null ? uAvg.toFixed(2) : "N/A"}`)}" title="Cliquer pour afficher ou masquer les notes">
                                        <div class="oge-ue-header-top">
                                            <div class="oge-ue-title-group">
                                                <div class="oge-ue-name-row">
                                                    <span class="oge-ue-name" title="${escapeHtml(ueCardTitle)}">
                                                        ${escapeHtml(shortUEName)}
                                                    </span>
                                                    ${isBlockedUE ? `<span class="oge-ue-blocked-tag" title="${blockedTagTooltip}">Bloqué</span>` : ""}
                                                    ${newCountInUE > 0 ? `<span class="oge-ue-new-pill" title="${newCountInUE} nouvelle(s) note(s)">+${newCountInUE} nouv.</span>` : ""}
                                                </div>
                                            </div>

                                            <div class="oge-ue-score-group">
                                                <span class="oge-ue-badge ${uColor}" title="${isBlockedUE ? blockedTagTooltip : "Moyenne de la compétence"}">
                                                    ${uAvg !== null ? uAvg.toFixed(2) : "N/A"}${ueAdjStar}
                                                </span>
                                            </div>
                                        </div>

                                        <div class="oge-ue-frames">
                                            <span class="oge-ue-stat-box is-ressources" title="Moyenne du pôle Ressources (coeff ${formatCoeff(poleCCCoeff)}, ${pctCC}%)">
                                                <span class="oge-pole-box-label">Ressources</span>
                                                <span class="oge-ue-stat-box-values">
                                                    <b class="${ccColor}">${ccAvg !== null ? ccAvg.toFixed(2) : "N/A"}</b>
                                                    ${badgeRangCC}
                                                </span>
                                            </span>
                                            <span class="oge-ue-stat-box is-sae" title="Moyenne du pôle SAÉ (coeff ${formatCoeff(poleSAECoeff)}, ${pctSAE}%)">
                                                <span class="oge-pole-box-label">SAÉ</span>
                                                <span class="oge-ue-stat-box-values">
                                                    <b class="${saeColor}">${saeAvg !== null ? saeAvg.toFixed(2) : "N/A"}</b>
                                                    ${badgeRangSAE}
                                                </span>
                                            </span>
                                        </div>

                                        ${syntheseUE?.statsUE
                                            ? this.renduStatsJury.rendreStatsCarteUE(syntheseUE)
                                            : `
                                                <div class="oge-ue-progress-track" aria-hidden="true">
                                                    <div class="oge-ue-progress-fill" style="width: ${pct}%; background: ${fillColor};"></div>
                                                </div>
                                            `}
                                    </div>

                                    ${isExpanded ? this.rendreNotesDepliees(simulateur, ue, idx, poleViewMode, ccAvg, saeAvg, pctCC, pctSAE, isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles, syntheseUE) : ""}
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>

                <div class="oge-dashboard-footer">
                    <button id="oge-copy-synthesis" class="oge-footer-btn" type="button">
                        Copier la synthèse
                    </button>
                    ${juryDate ? `
                        <span class="oge-footer-note">Les vraies moyennes et classements ne seront visibles qu'à partir du <b>${escapeHtml(juryDate)}</b></span>
                    ` : ""}
                </div>
            </main>
            <div class="oge-credit-footer">OGE Parser — Projet original par Helix (helix7090) · Développé par Joachim (FreezWRLD)</div>
        `;
    }

    /**
     * Génère le HTML du bouton flottant et de la modale de simulation active.
     */
    public rendreCoucheFlottante(
        simulateur: SimulateurNotes,
        isAddModalOpen: boolean,
        editingNote: EditingNoteState | null,
        addFormResource: string,
        isSimulationMode: boolean = false
    ): string {
        const hasSimChanges = simulateur.estSimule();
        const fabTitle = isSimulationMode
            ? "Désactiver le mode modification/ajout (conserver la simulation)"
            : "Activer le mode simulation";
        return `
            <div class="oge-fab-stack">
                ${hasSimChanges ? `
                    <button id="oge-fab-reset-sim" class="oge-fab-reset" type="button" title="Réinitialiser et quitter la simulation" aria-label="Réinitialiser et quitter la simulation">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M3 12a9 9 0 1 0 3-6.7L3 8"/>
                            <path d="M3 3v5h5"/>
                        </svg>
                    </button>
                ` : ""}
                <button id="oge-fab-add-note" class="oge-fab-add ${isSimulationMode ? "is-sim-active" : ""}" type="button" title="${fabTitle}" aria-label="${fabTitle}" aria-pressed="${isSimulationMode}">
                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M9 3h6"/>
                        <path d="M10 3v5.4a2 2 0 0 1-.4 1.2L4.9 16.5A2.5 2.5 0 0 0 6.9 20.5h10.2a2.5 2.5 0 0 0 2-4l-4.7-6.9a2 2 0 0 1-.4-1.2V3"/>
                        <path d="M7.5 15h9"/>
                    </svg>
                </button>
            </div>
            ${isAddModalOpen ? this.rendreModaleNote(simulateur, editingNote, addFormResource) : ""}
        `;
    }

    private rendreNotesDepliees(
        simulateur: SimulateurNotes,
        ue: UE,
        ueIdx: number,
        poleViewMode: "all" | "ressources" | "sae",
        ccAvg: number | null,
        saeAvg: number | null,
        pctCC: number,
        pctSAE: number,
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreintesParNoteId?: ReadonlyMap<string, string>,
        empreintesNouvelles?: ReadonlySet<string>,
        syntheseUE?: SyntheseJuryUE | null
    ): string {
        const allNotes = simulateur.extraireNotesPourUE(ueIdx, ue, showSimulationData);
        const resNotes = allNotes.filter(n => n.pole === "ressources");
        const saeNotes = allNotes.filter(n => n.pole === "sae");

        const showRes = poleViewMode === "all" || poleViewMode === "ressources";
        const showSae = poleViewMode === "all" || poleViewMode === "sae";
        const ccColor = DOMElementBuilder.GetColor(ccAvg);
        const saeColor = DOMElementBuilder.GetColor(saeAvg);

        const resHtml = this.rendreRessourcesPole(
            simulateur, resNotes, ue, ueIdx, "ressources", isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles, syntheseUE
        );
        const saeHtml = this.rendreRessourcesPole(
            simulateur, saeNotes, ue, ueIdx, "sae", isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles, syntheseUE
        );

        return `
            <div class="oge-ue-unfolded">
                <div class="oge-semester-tabs oge-pole-switch" role="tablist" aria-label="Affichage des pôles">
                    <button type="button" role="tab" aria-selected="${poleViewMode === "all"}" class="oge-semester-tab ${poleViewMode === "all" ? "is-active" : ""}" data-action="switch-pole" data-pole="all">
                        Tout
                    </button>
                    <button type="button" role="tab" aria-selected="${poleViewMode === "ressources"}" class="oge-semester-tab ${poleViewMode === "ressources" ? "is-active" : ""}" data-action="switch-pole" data-pole="ressources">
                        Ressources (${resNotes.length})
                    </button>
                    <button type="button" role="tab" aria-selected="${poleViewMode === "sae"}" class="oge-semester-tab ${poleViewMode === "sae" ? "is-active" : ""}" data-action="switch-pole" data-pole="sae">
                        SAÉ (${saeNotes.length})
                    </button>
                </div>

                <div class="oge-poles-layout ${poleViewMode === "all" ? "is-split" : "is-single"}">
                    ${showRes ? `
                        <div class="oge-pole-group is-ressources">
                            <div class="oge-pole-header is-ressources">
                                <span class="oge-pole-header-left">
                                    <span class="oge-pole-dot is-ressources" aria-hidden="true"></span>
                                    <span>PÔLE RESSOURCES · ${pctCC}%</span>
                                </span>
                                <span class="oge-pole-header-avg ${ccColor}">${ccAvg !== null ? ccAvg.toFixed(2) : "N/A"}</span>
                            </div>
                            ${this.renduStatsJury.rendreStatsEntetePole(syntheseUE?.statsPoleCC ?? null)}
                            <div class="oge-notes-vertical-list">
                                ${resHtml || `<div class="oge-pole-empty">Aucune note dans ce pôle.</div>`}
                            </div>
                        </div>
                    ` : ""}

                    ${showSae ? `
                        <div class="oge-pole-group is-sae">
                            <div class="oge-pole-header is-sae">
                                <span class="oge-pole-header-left">
                                    <span class="oge-pole-dot is-sae" aria-hidden="true"></span>
                                    <span>PÔLE SAÉ · ${pctSAE}%</span>
                                </span>
                                <span class="oge-pole-header-avg ${saeColor}">${saeAvg !== null ? saeAvg.toFixed(2) : "N/A"}</span>
                            </div>
                            ${this.renduStatsJury.rendreStatsEntetePole(syntheseUE?.statsPoleSAE ?? null)}
                            <div class="oge-notes-vertical-list">
                                ${saeHtml || `<div class="oge-pole-empty">Aucune note dans ce pôle.</div>`}
                            </div>
                        </div>
                    ` : ""}
                </div>
            </div>
        `;
    }

    private rendreRessourcesPole(
        simulateur: SimulateurNotes,
        poleNotes: NoteItem[],
        ue: UE,
        ueIdx: number,
        pole: "ressources" | "sae",
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreintesParNoteId?: ReadonlyMap<string, string>,
        empreintesNouvelles?: ReadonlySet<string>,
        syntheseUE?: SyntheseJuryUE | null
    ): string {
        const groups = new Map<string, {resIdx: number; resourceName: string; resourceCoeff: number; notes: NoteItem[]}>();

        if (syntheseUE) {
            const saeCutoff = ue.SAEIndex;
            ue.Ressources.forEach((res, resIdx) => {
                const resPole: "ressources" | "sae" = resIdx >= saeCutoff ? "sae" : "ressources";
                if (resPole !== pole) {
                    return;
                }
                const statsRes = syntheseUE.statsRessources[resIdx] ?? null;
                if (statsRes !== null) {
                    const fallback = resPole === "sae" ? `SAÉ ${resIdx - saeCutoff + 1}` : `R${resIdx + 1}`;
                    const nom = simulateur.obtenirNomRessource(ueIdx, resIdx, fallback);
                    groups.set(`r_${resIdx}`, {
                        resIdx,
                        resourceName: nom,
                        resourceCoeff: res.Coefficient,
                        notes: []
                    });
                }
            });
        }

        poleNotes.forEach(n => {
            const key = n.resIndex >= 0 ? `r_${n.resIndex}` : `c_${n.resourceName}`;
            const existing = groups.get(key) ?? {
                resIdx: n.resIndex,
                resourceName: n.resourceName,
                resourceCoeff: n.resourceCoeff,
                notes: []
            };
            existing.notes.push(n);
            groups.set(key, existing);
        });

        if (groups.size === 0) {
            return "";
        }

        return Array.from(groups.values()).map(({resIdx, resourceName, resourceCoeff, notes: groupNotes}) => {
            const rawTitle = (groupNotes[0]?.resourceName || resourceName) || "Ressource simulée";
            const cleanTitle = simulateur.supprimerCoeffFinal(rawTitle) || rawTitle;
            const resCoeff = resIdx >= 0 && ue.Ressources[resIdx]
                ? ue.Ressources[resIdx].Coefficient
                : resourceCoeff;
            const statsRes = resIdx >= 0 ? (syntheseUE?.statsRessources[resIdx] ?? null) : null;
            const computedResAvg = showSimulationData
                ? simulateur.calculerMoyenneRessource(groupNotes, ue, resIdx)
                : (resIdx >= 0 && ue.Ressources[resIdx] ? ue.Ressources[resIdx].Average : null);
            const resAvg = !showSimulationData && statsRes?.vous !== null && statsRes?.vous !== undefined
                ? statsRes.vous
                : computedResAvg;
            const avgColor = DOMElementBuilder.GetColor(resAvg);
            const avgText = resAvg !== null ? resAvg.toFixed(2) : "N/A";
            const displayTitle = this.formatResourceTitle(cleanTitle);
            const resHeat = Math.min(1, Math.max(0, Math.floor(resCoeff / 10) / 6)).toFixed(2);
            const safeCleanTitle = escapeHtml(cleanTitle);

            return `
                <div class="oge-res-group is-${pole}">
                    <div class="oge-res-header">
                        <div class="oge-res-title-wrap">
                            <span class="oge-res-name" title="${safeCleanTitle}">${escapeHtml(displayTitle)}</span>
                        </div>
                        <div class="oge-res-header-right">
                            ${isSimulationMode && resIdx >= 0 ? `
                                <button type="button" class="oge-res-add-btn" data-action="start-add-note-res" data-ue="${ueIdx}" data-res="${resIdx}" data-pole="${pole}" data-res-name="${safeCleanTitle}" title="Ajouter une note de simulation à cette ressource">+ Note</button>
                            ` : ""}
                            <span class="oge-res-avg ${avgColor}">
                                Moyenne : ${avgText}
                                ${resCoeff > 0 ? `<span class="oge-chip-coeff oge-res-chip-coeff" style="--coeff-heat: ${resHeat};">x${formatCoeff(resCoeff)}</span>` : ""}
                            </span>
                        </div>
                    </div>
                    ${this.renduStatsJury.rendreStatsRessource(statsRes)}
                    ${groupNotes.length > 0 ? `
                        <div class="oge-res-notes-list">
                            ${this.rendreNotesGroupees(simulateur, groupNotes, isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles)}
                        </div>
                    ` : ""}
                </div>
            `;
        }).join("");
    }

    private formatResourceTitle(title: string): string {
        return title
            .replace(/^R\s*(\d+)\.(\d+)\b/i, (_, s, n) => `${s}.${n.padStart(2, "0")}`)
            .replace(/^SA[EÉ]\s*(\d+)\.(?:[A-Za-zÀ-ÿ]+\.)?0*(\d+)\b/i, (_, s, n) => `S${s}.${n}`);
    }

    private rendreNotesGroupees(
        simulateur: SimulateurNotes,
        notes: NoteItem[],
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreintesParNoteId?: ReadonlyMap<string, string>,
        empreintesNouvelles?: ReadonlySet<string>
    ): string {
        const typeGroups = new Map<string, {label: string; notes: NoteItem[]}>();
        notes.forEach(n => {
            const label = (n.sectionName || "Note").trim();
            const key = label.toLowerCase();
            const existing = typeGroups.get(key) ?? {label, notes: []};
            existing.notes.push(n);
            typeGroups.set(key, existing);
        });

        return Array.from(typeGroups.values()).map(({label, notes: typeNotes}) => {
            if (typeNotes.length === 1) {
                return this.rendreLigneNote(simulateur, typeNotes[0], isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles);
            }

            const groupAvg = showSimulationData
                ? simulateur.calculerMoyenneGroupeNotes(typeNotes)
                : simulateur.calculerMoyenneGroupeOfficielle(typeNotes);
            const groupAvgColor = DOMElementBuilder.GetColor(groupAvg);
            const groupAvgText = groupAvg !== null ? groupAvg.toFixed(2) : "N/A";
            const totalCoeff = typeNotes.reduce((acc, n) => acc + (n.coefficient > 0 ? n.coefficient : 0), 0);
            const groupHeat = Math.min(1, Math.max(0, (totalCoeff - 1) / 9)).toFixed(2);
            const safeLabel = escapeHtml(label);

            return `
                <div class="oge-note-group">
                    <div class="oge-note-group-header">
                        <div class="oge-note-group-left">
                            <span class="oge-note-title" title="${safeLabel}">${safeLabel}</span>
                        </div>
                        <div class="oge-note-group-right">
                            <span class="oge-note-grade-val ${groupAvgColor}">${groupAvgText}</span>
                            <span class="oge-chip-coeff" style="--coeff-heat: ${groupHeat};">x${formatCoeff(totalCoeff)}</span>
                        </div>
                    </div>
                    <div class="oge-note-group-items">
                        ${typeNotes.map(n => this.rendrePuceNote(simulateur, n, isSimulationMode, showSimulationData, empreintesParNoteId, empreintesNouvelles)).join("")}
                    </div>
                </div>
            `;
        }).join("");
    }

    private getNoteStateClasses(simulateur: SimulateurNotes, n: NoteItem, isSimulationMode: boolean, showSimulationData: boolean): string {
        const prefix = isSimulationMode ? "" : "is-readonly";
        if (!showSimulationData) {
            return prefix;
        }
        const isDisabled = simulateur.estDesactivee(n.id);
        const isEdited = simulateur.estModifiee(n.id);
        return `${prefix} ${isDisabled ? "is-disabled" : ""} ${n.isCustom ? "is-custom" : ""} ${isEdited ? "is-edited" : ""}`.trim();
    }

    private rendreActionsNote(
        n: NoteItem,
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreinte?: string,
        estNouvelle: boolean = false
    ): string {
        const gradeVal = showSimulationData ? n.grade : (n.originalGrade ?? n.grade);
        const color = DOMElementBuilder.GetColor(gradeVal);
        const heat = Math.min(1, Math.max(0, (n.coefficient - 1) / 9)).toFixed(2);
        const safeNoteId = escapeHtml(n.id);
        return `
            ${estNouvelle && empreinte ? `
                <span class="oge-new-badge">Nouvelle</span>
                <button type="button" class="oge-mark-seen-btn" data-action="mark-note-seen" data-empreinte="${escapeHtml(empreinte)}" title="Marquer cette note comme vue" aria-label="Marquer cette note comme vue">Vu</button>
            ` : ""}
            ${isSimulationMode ? `
                <button class="oge-note-edit-btn" data-action="edit-note" data-note-id="${safeNoteId}" data-ue-index="${n.ueIndex}" type="button" title="Modifier cette note (simulation)" aria-label="Modifier cette note">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M12 20h9"/>
                        <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/>
                    </svg>
                </button>
            ` : ""}
            <span class="oge-note-grade-val ${color}">
                ${gradeVal !== null ? gradeVal.toFixed(2) : "N/A"}
            </span>
            <span class="oge-chip-coeff" style="--coeff-heat: ${heat};">x${formatCoeff(n.coefficient)}</span>
            ${isSimulationMode && n.isCustom ? `
                <button class="oge-note-remove-btn" data-action="remove-custom-note" data-note-id="${safeNoteId}" type="button" title="Supprimer cette note simulée" aria-label="Supprimer cette note simulée">✕</button>
            ` : ""}
        `;
    }

    private rendrePuceNote(
        simulateur: SimulateurNotes,
        n: NoteItem,
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreintesParNoteId?: ReadonlyMap<string, string>,
        empreintesNouvelles?: ReadonlySet<string>
    ): string {
        const safeTitle = escapeHtml(n.sectionName || "Note");
        const safeId = escapeHtml(n.id);
        const empreinte = empreintesParNoteId?.get(n.id);
        const estNouvelle = Boolean(empreinte && empreintesNouvelles?.has(empreinte));
        const simAttrs = isSimulationMode
            ? ` data-action="toggle-note" data-note-id="${safeId}" role="button" tabindex="0" aria-pressed="${!simulateur.estDesactivee(n.id)}"`
            : "";
        return `
            <div class="oge-note-chip ${this.getNoteStateClasses(simulateur, n, isSimulationMode, showSimulationData)}${estNouvelle ? " is-new-eval" : ""}"${simAttrs} title="${safeTitle}">
                ${this.rendreActionsNote(n, isSimulationMode, showSimulationData, empreinte, estNouvelle)}
            </div>
        `;
    }

    private rendreLigneNote(
        simulateur: SimulateurNotes,
        n: NoteItem,
        isSimulationMode: boolean,
        showSimulationData: boolean,
        empreintesParNoteId?: ReadonlyMap<string, string>,
        empreintesNouvelles?: ReadonlySet<string>
    ): string {
        const safeTitle = escapeHtml(n.sectionName || "Note");
        const safeId = escapeHtml(n.id);
        const empreinte = empreintesParNoteId?.get(n.id);
        const estNouvelle = Boolean(empreinte && empreintesNouvelles?.has(empreinte));
        const simAttrs = isSimulationMode
            ? ` data-action="toggle-note" data-note-id="${safeId}" role="button" tabindex="0" aria-pressed="${!simulateur.estDesactivee(n.id)}"`
            : "";
        return `
            <div class="oge-note-row ${this.getNoteStateClasses(simulateur, n, isSimulationMode, showSimulationData)}${estNouvelle ? " is-new-eval" : ""}"${simAttrs} title="${safeTitle}">
                <div class="oge-note-row-left">
                    <span class="oge-note-title">${safeTitle}</span>
                </div>

                <div class="oge-note-row-right">
                    ${this.rendreActionsNote(n, isSimulationMode, showSimulationData, empreinte, estNouvelle)}
                </div>
            </div>
        `;
    }

    private rendreModaleNote(
        simulateur: SimulateurNotes,
        editingNote: EditingNoteState | null,
        addFormResource: string
    ): string {
        if (editingNote) {
            const defaultGrade = editingNote.currentGrade !== null ? parseFloat(editingNote.currentGrade.toFixed(2)) : 12;
            const origLabel = !editingNote.isCustom && editingNote.originalGrade !== null && simulateur.estModifiee(editingNote.id)
                ? ` · Originale : ${editingNote.originalGrade.toFixed(2)}/20`
                : "";

            return `
                <div class="oge-sim-modal-backdrop" id="oge-sim-modal-backdrop">
                    <div class="oge-sim-modal" role="dialog" aria-modal="true" aria-label="Modifier la note">
                        <div class="oge-sim-modal-title">Modifier la note</div>
                        <div class="oge-sim-modal-subtitle">${escapeHtml(editingNote.label)}${escapeHtml(origLabel)}</div>

                        <div class="oge-sim-metrics-row">
                            <div class="oge-sim-field">
                                <label class="oge-add-label" for="oge-input-grade">Note simulée</label>
                                <div class="oge-bareme-group">
                                    <div class="oge-stepper">
                                        <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="-0.5" aria-label="Diminuer la note">-</button>
                                        <input type="number" step="0.25" min="0" value="${defaultGrade}" class="oge-add-input" id="oge-input-grade" />
                                        <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="0.5" aria-label="Augmenter la note">+</button>
                                    </div>
                                    <span class="oge-bareme-slash">/</span>
                                    <input type="number" step="1" min="1" value="20" class="oge-add-input oge-bareme-input" id="oge-input-bareme" aria-label="Barème" />
                                </div>
                            </div>
                        </div>

                        <div class="oge-sim-actions">
                            ${!editingNote.isCustom && simulateur.estModifiee(editingNote.id) ? `
                                <button class="oge-add-btn-reset" data-action="reset-edit-note" type="button">Rétablir</button>
                            ` : ""}
                            <button class="oge-add-btn-cancel" data-action="cancel-add-note" type="button">Annuler</button>
                            <button class="oge-add-btn-confirm" data-action="confirm-edit-note" type="button">Simuler</button>
                        </div>
                    </div>
                </div>
            `;
        }

        const resources = simulateur.obtenirRessourcesUniques();
        const initialRes = simulateur.supprimerCoeffFinal(addFormResource);

        return `
            <div class="oge-sim-modal-backdrop" id="oge-sim-modal-backdrop">
                <div class="oge-sim-modal" role="dialog" aria-modal="true" aria-label="Ajouter une note de simulation">
                    <div class="oge-sim-modal-title">Ajouter une note de simulation</div>

                    <div class="oge-sim-field">
                        <label class="oge-add-label" for="oge-sim-resource-input">Ressource</label>
                        <div class="oge-combobox" id="oge-combobox">
                            <input type="text" id="oge-sim-resource-input" class="oge-combobox-input" value="${escapeHtml(initialRes)}" placeholder="Choisir ou saisir une ressource..." autocomplete="off" />
                            <button type="button" class="oge-combobox-toggle" id="oge-combobox-toggle" aria-label="Afficher les ressources">▾</button>
                            <div class="oge-combobox-list" id="oge-combobox-list">
                                ${resources.map(r => {
                                    const safeRes = escapeHtml(r);
                                    return `<button type="button" class="oge-combobox-option" data-res-option="${safeRes}">${safeRes}</button>`;
                                }).join("")}
                            </div>
                        </div>
                    </div>

                    <div class="oge-sim-metrics-row">
                        <div class="oge-sim-field">
                            <label class="oge-add-label" for="oge-input-grade">Note</label>
                            <div class="oge-bareme-group">
                                <div class="oge-stepper">
                                    <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="-0.5" aria-label="Diminuer la note">-</button>
                                    <input type="number" step="0.25" min="0" value="12" class="oge-add-input" id="oge-input-grade" />
                                    <button type="button" class="oge-stepper-btn" data-step-target="oge-input-grade" data-step="0.5" aria-label="Augmenter la note">+</button>
                                </div>
                                <span class="oge-bareme-slash">/</span>
                                <input type="number" step="1" min="1" value="20" class="oge-add-input oge-bareme-input" id="oge-input-bareme" aria-label="Barème" />
                            </div>
                        </div>

                        <div class="oge-sim-field">
                            <label class="oge-add-label" for="oge-input-coeff">Coef</label>
                            <div class="oge-stepper">
                                <button type="button" class="oge-stepper-btn" data-step-target="oge-input-coeff" data-step="-0.5" aria-label="Diminuer le coefficient">-</button>
                                <input type="number" step="0.5" min="0.5" max="40" value="1" class="oge-add-input" id="oge-input-coeff" />
                                <button type="button" class="oge-stepper-btn" data-step-target="oge-input-coeff" data-step="0.5" aria-label="Augmenter le coefficient">+</button>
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
}
