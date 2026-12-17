import {calculerMoyennePonderee} from "../../core/model/math/MoyennePonderee";
import {StringParser} from "../../core/model/parsing/StringParser";
// Réutilise DOMElementBuilder.GetColor (classification Green/Orange/Red/Black) issu d'OGE Parser v5.7 d'Helix (helix7090) — voir README.md (art. L122-6-1 CPI).
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {
    cleanText,
    escapeHtml,
    formaterLibellesSemestresCourts,
    inferCompetencyNumber,
    rendreSelecteurSemestresHtml,
    setHtmlContent,
    simplifierOngletsSemestresNatifs
} from "./DomUtils";
import {extraireNomEtudiant, OgeShell} from "./OgeShell";
import {OgeTheme} from "./OgeTheme";
import {SemesterStore} from "./SemesterStore";
import {
    EvaluationDatee,
    HistoriqueMoyennes
} from "./services/HistoriqueMoyennes";
import {
    construireEmpreinteDetail,
    construireEmpreinteMatiereDetail,
    EntreeNoteSuivie,
    normaliserCleMatiere,
    SuiviNouvellesNotes
} from "./services/SuiviNouvellesNotes";
import {CLES_STOCKAGE, IPreferencesStockage} from "./storage/PreferencesStockage";

type DetailsViewMode = "max" | "native";
type RankTone = "Green" | "Yellow" | "Orange" | "Red" | "Neutral";

interface DetailLeafNode {
    linkId: string;
    name: string;
    pole: "ressources" | "sae";
    noteCount: number;
    hasNewNote: boolean;
    isSelected: boolean;
}

interface DetailPoleNode {
    title: string;
    pole: "ressources" | "sae";
    items: DetailLeafNode[];
}

interface DetailUENode {
    title: string;
    poles: DetailPoleNode[];
    hasNewNote: boolean;
    totalNotes: number;
}

interface DetailEvalRow {
    dateText: string;
    dateMs: number;
    label: string;
    rawGrade: number | null;
    bareme: number;
    gradeOn20: number | null;
    coeff: number;
    rank: string;
    rankTone: RankTone;
    isNew: boolean;
    isScheduled: boolean;
    scheduledDate: string | null;
}

interface DetailSection {
    title: string;
    coeff: number;
    average: number | null;
    rows: DetailEvalRow[];
}

interface DetailPanelData {
    subjectTitle: string;
    average: number | null;
    sections: DetailSection[];
}

/**
 * Interface Max pour la page Détail des Notes (detailsEtu.xhtml)
 * avec détection des "(nouvelle note)" et mise en page compacte desktop + mobile.
 */
export class DetailsPageView {
    private readonly ROOT_ID = "oge-details-root";
    private readonly shell: OgeShell;
    private readonly preferences: IPreferencesStockage;
    private readonly suiviNotes: SuiviNouvellesNotes;
    private readonly historiqueMoyennes: HistoriqueMoyennes;
    private readonly store?: SemesterStore;

    private currentViewMode: DetailsViewMode = "max";
    private selectedLinkId: string = "";
    private mobileShowDetail: boolean = false;
    private collapsedUEIndices: Set<number> = new Set<number>();
    private autoSelectedForFormKey: string = "";
    private currentDetailCleSemestre: string = "semestre-courant";
    private currentDetailScopeMatieres: string = "details-matieres:default";
    private currentDetailScopePanel: string = "details-panel:default";
    private currentDetailNewSubjectEmpreintes: string[] = [];
    private currentDetailNewRowEmpreintes: string[] = [];
    private currentSelectedSubjectTitle: string = "";

    /**
     * Monte l'interface Détail des Notes et observe les mises à jour AJAX JSF.
     *
     * @param shell Enveloppe de navigation unifiée OGE Max.
     * @param preferences Stockage des préférences utilisateur.
     * @param suiviNotes Service optionnel de suivi des nouvelles notes.
     * @param historiqueMoyennes Service optionnel d'historique d'évolution des moyennes.
     * @param store Gestionnaire multi-semestres optionnel pour réagir aux détections en arrière-plan.
     */
    public static SetupWithAjaxObserver(
        shell: OgeShell,
        preferences: IPreferencesStockage,
        suiviNotes?: SuiviNouvellesNotes,
        historiqueMoyennes?: HistoriqueMoyennes,
        store?: SemesterStore
    ): DetailsPageView {
        const view = new DetailsPageView(shell, preferences, suiviNotes, historiqueMoyennes, store);

        const observeTarget = document.querySelector(".layout-content") ?? document.body;
        if (observeTarget && typeof MutationObserver !== "undefined") {
            let debounceTimer: number | undefined;
            const observer = new MutationObserver((mutations) => {
                const relevant = mutations.some((m) => {
                    if (m.target instanceof HTMLElement && m.target.closest("#oge-details-root, #oge-shell-root")) {
                        return false;
                    }
                    return Array.from(m.addedNodes).some((n) =>
                        n instanceof HTMLElement
                        && !n.closest("#oge-details-root, #oge-shell-root")
                    );
                });
                if (!relevant) return;

                window.clearTimeout(debounceTimer);
                debounceTimer = window.setTimeout(() => view.refresh(), 80);
            });
            observer.observe(observeTarget, {childList: true, subtree: true});
        }

        return view;
    }

    /**
     * Initialise la vue détaillée des notes avec ses dépendances injectées (sans singleton).
     *
     * @param shell Enveloppe OgeShell partagée.
     * @param preferences Service de persistance des préférences.
     * @param suiviNotes Service optionnel de suivi des nouvelles notes.
     * @param historiqueMoyennes Service optionnel d'historique d'évolution des moyennes.
     * @param store Gestionnaire multi-semestres optionnel.
     */
    public constructor(
        shell: OgeShell,
        preferences: IPreferencesStockage,
        suiviNotes?: SuiviNouvellesNotes,
        historiqueMoyennes?: HistoriqueMoyennes,
        store?: SemesterStore
    ) {
        this.shell = shell;
        this.preferences = preferences;
        this.store = store;
        this.suiviNotes = suiviNotes
            ?? new SuiviNouvellesNotes(this.preferences, () => extraireNomEtudiant(this.preferences));
        this.historiqueMoyennes = historiqueMoyennes
            ?? new HistoriqueMoyennes(this.preferences, () => extraireNomEtudiant(this.preferences));
        const savedView = this.preferences.lireTexte(CLES_STOCKAGE.vueDetails);
        if (savedView === "max" || savedView === "native") {
            this.currentViewMode = savedView;
        }
        this.init();
        if (this.store) {
            this.store.onChange(() => this.refresh());
        }
    }

    private getOverlayMountTarget(): HTMLElement {
        return (document.querySelector(".layout-main") as HTMLElement | null) ?? document.body;
    }

    private init(): void {
        OgeTheme.apply();
        this.shell.refreshMetadata();

        const mountTarget = this.getOverlayMountTarget();
        if (!document.getElementById(this.ROOT_ID)) {
            const root = document.createElement("div");
            root.id = this.ROOT_ID;
            mountTarget.appendChild(root);
        }

        this.applyViewMode(this.currentViewMode);
        this.refresh();
    }

    private setHtmlContent(target: HTMLElement, html: string): void {
        setHtmlContent(target, html);
    }

    private escapeHtml(text: string): string {
        return escapeHtml(text);
    }

    private updateHeaderControls(): void {
        this.shell.setRightControls(`
            <div class="oge-header-view-selector" role="group" aria-label="Mode d'affichage">
                <button id="oge-details-btn-max" class="oge-header-view-btn ${this.currentViewMode === "max" ? "is-active" : ""}" type="button" aria-pressed="${this.currentViewMode === "max"}">
                    <span>Max</span>
                </button>
                <button id="oge-details-btn-native" class="oge-header-view-btn ${this.currentViewMode === "native" ? "is-active" : ""}" type="button" aria-pressed="${this.currentViewMode === "native"}">
                    <span>Natif</span>
                </button>
            </div>
        `, (container) => {
            const btnMax = container.querySelector("#oge-details-btn-max") as HTMLElement | null;
            const btnNative = container.querySelector("#oge-details-btn-native") as HTMLElement | null;
            if (btnMax) btnMax.onclick = () => this.applyViewMode("max");
            if (btnNative) btnNative.onclick = () => this.applyViewMode("native");
        });
    }

    private applyViewMode(mode: DetailsViewMode): void {
        this.currentViewMode = mode;
        this.preferences.ecrireTexte(CLES_STOCKAGE.vueDetails, mode);

        const isMax = mode === "max";
        const root = document.getElementById(this.ROOT_ID);
        if (root) {
            root.style.display = isMax ? "block" : "none";
        }
        document.body.classList.toggle("oge-details-native", !isMax);
        document.body.style.overflow = isMax ? "hidden" : "";

        this.updateHeaderControls();
    }

    private parseTree(activeSubjectTitle: string): DetailUENode[] {
        const treeRoot = document.querySelector("#mainFormDetailNote .ui-tree-container > li.ui-treenode");
        if (!treeRoot) return [];

        const ueNodes = Array.from(treeRoot.querySelectorAll(":scope > ul.ui-treenode-children > li.ui-treenode"));
        const result: DetailUENode[] = [];
        const normalizedActive = activeSubjectTitle.replace(/\s+/g, " ").trim().toLowerCase();

        ueNodes.forEach((ueLi) => {
            const ueLabel = ueLi.querySelector(":scope > .ui-treenode-content .ui-treenode-label")?.textContent?.replace(/\s+/g, " ").trim() ?? "UE";
            const poleLis = Array.from(ueLi.querySelectorAll(":scope > ul.ui-treenode-children > li.ui-treenode"));
            const poles: DetailPoleNode[] = [];
            let ueHasNew = false;
            let ueNotes = 0;

            poleLis.forEach((poleLi) => {
                const poleText = poleLi.querySelector(":scope > .ui-treenode-content .ui-treenode-label")?.textContent?.replace(/\s+/g, " ").trim() ?? "Pôle";
                const pole: "ressources" | "sae" = /sa[eé]/i.test(poleText) ? "sae" : "ressources";
                const leafLis = Array.from(poleLi.querySelectorAll(":scope > ul.ui-treenode-children > li.ui-treenode-leaf"));
                const items: DetailLeafNode[] = [];

                leafLis.forEach((leafLi) => {
                    const labelEl = leafLi.querySelector(":scope > .ui-treenode-content .ui-treenode-label") as HTMLElement | null;
                    const linkEl = labelEl?.querySelector("a") as HTMLAnchorElement | null;
                    if (!labelEl || !linkEl) return;

                    const rawName = (linkEl.textContent ?? "").replace(/^\s*-\s*/, "").replace(/\s+/g, " ").trim();
                    const fullText = (labelEl.textContent ?? "").replace(/\s+/g, " ").trim();
                    const countMatch = fullText.match(/\((\d+)\s*notes?\)/i);
                    const noteCount = countMatch ? parseInt(countMatch[1], 10) : 0;

                    const hasNewText = /nouvelle\s+note|nouvelles\s+notes|\(\s*nouveau\s*\)/i.test(fullText);
                    const hasRedFont = Array.from(labelEl.querySelectorAll("font, span")).some((el) => {
                        const styleAttr = (el.getAttribute("style") ?? "") + " " + (el.getAttribute("color") ?? "");
                        const t = el.textContent ?? "";
                        return /nouv/i.test(t) || (/red|#ff0000|#ee0000|#cc0000|255,\s*0,\s*0/i.test(styleAttr) && t.trim().length > 0);
                    });
                    const hasNewNote = hasNewText || hasRedFont;
                    if (hasNewNote) ueHasNew = true;
                    ueNotes += noteCount;

                    const isSelected = this.selectedLinkId
                        ? linkEl.id === this.selectedLinkId
                        : (normalizedActive.length > 0 && rawName.toLowerCase() === normalizedActive);

                    items.push({
                        linkId: linkEl.id,
                        name: rawName,
                        pole,
                        noteCount,
                        hasNewNote,
                        isSelected
                    });
                });

                if (items.length > 0) {
                    poles.push({title: poleText, pole, items});
                }
            });

            if (poles.length > 0) {
                result.push({title: ueLabel, poles, hasNewNote: ueHasNew, totalNotes: ueNotes});
            }
        });

        return result;
    }

    private parseDateMs(dateText: string): number {
        const m = dateText.match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (!m) return 0;
        return new Date(parseInt(m[3], 10), parseInt(m[2], 10) - 1, parseInt(m[1], 10)).getTime();
    }

    private detectRankTone(span: HTMLElement | null): RankTone {
        if (!span) {
            return "Neutral";
        }
        const style = (span.getAttribute("style") ?? "").toLowerCase();
        const couleurs: ReadonlyArray<readonly [RegExp, RankTone]> = [
            [/00cc00|0,\s*204,\s*0/, "Green"],
            [/cccc00|204,\s*204,\s*0/, "Yellow"],
            [/ff7f00|255,\s*127,\s*0|ff8e4d/, "Orange"],
            [/ee0000|238,\s*0,\s*0|ff0000|255,\s*0,\s*0/, "Red"]
        ];
        const trouve = couleurs.find(([motif]) => motif.test(style));
        return trouve ? trouve[1] : "Neutral";
    }

    private lireTexteCellule(cell: Element | undefined): string {
        if (!cell) return "";
        if (typeof cell.cloneNode === "function") {
            const clone = cell.cloneNode(true) as Element;
            clone.querySelectorAll?.(".ui-column-title").forEach((el) => el.remove());
            return clone.textContent?.replace(/\s+/g, " ").trim() ?? "";
        }
        return cell.textContent?.replace(/\s+/g, " ").trim() ?? "";
    }

    private parseDetailPanel(selectedLeafHasNew: boolean): DetailPanelData | null {
        const panel = document.querySelector('#mainFormDetailNote [id$="listeEvaluation_content"]')
            ?? document.querySelector('#mainFormDetailNote [id$="listeEvaluation"]');
        if (!panel) return null;

        const subjectTitle = panel.querySelector("h2")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const tables = Array.from(panel.querySelectorAll('table[id$="notesEtudiantPC"]'));
        if (!subjectTitle && tables.length === 0) return null;

        const sections: DetailSection[] = [];
        let maxDateMs = 0;

        tables.forEach((table) => {
            const headText = table.querySelector("thead td")?.textContent?.replace(/\s+/g, " ").trim() ?? "Évaluation";
            const coeffMatch = headText.match(/^(.*?)\s*\((\d+(?:[.,]\d+)?)\)\s*$/);
            const title = coeffMatch ? coeffMatch[1].trim() : headText;
            const coeff = coeffMatch ? parseFloat(coeffMatch[2].replace(",", ".")) : 1;

            const rows: DetailEvalRow[] = [];
            Array.from(table.querySelectorAll("tbody tr")).forEach((tr) => {
                const tds = Array.from(tr.querySelectorAll(":scope > td"));
                if (tds.length < 4) return;

                const dateRaw = this.lireTexteCellule(tds[0]);
                const dateMatch = dateRaw.match(/\d{2}\/\d{2}\/\d{4}/);
                const dateText = dateMatch ? dateMatch[0] : dateRaw.replace(/^Examen du\s*/i, "").trim();
                const dateMs = this.parseDateMs(dateText);

                const label = this.lireTexteCellule(tds[1]);
                const gradeCellText = this.lireTexteCellule(tds[2]);
                const detailNote = StringParser.ExtraireNoteCelluleDetail(gradeCellText);
                const rawGrade = detailNote.noteBrute;
                const bareme = detailNote.bareme;
                const gradeOn20 = rawGrade !== null ? (rawGrade / bareme) * 20 : null;
                if (!detailNote.estProgrammee && dateMs > maxDateMs) {
                    maxDateMs = dateMs;
                }

                const coefText = this.lireTexteCellule(tds[3]);
                const coefMatch = coefText.match(/(\d+(?:[.,]\d+)?)/);
                const rowCoeff = coefMatch ? parseFloat(coefMatch[1].replace(",", ".")) : 1;

                const rankCell = tds[4];
                const rankSpan = rankCell?.querySelector('span[style*="bold"], span:last-of-type') as HTMLElement | null;
                const rankRaw = this.lireTexteCellule(rankCell).replace(/Rang/i, "").replace(/\s+/g, " ").trim();
                const rankTone = this.detectRankTone(rankSpan);

                const rowHtmlText = tr.textContent ?? "";
                const isExplicitNew = !detailNote.estProgrammee && /nouvelle\s+note|nouveau/i.test(rowHtmlText);

                rows.push({
                    dateText,
                    dateMs,
                    label,
                    rawGrade,
                    bareme,
                    gradeOn20,
                    coeff: Number.isFinite(rowCoeff) && rowCoeff >= 0 ? rowCoeff : 1,
                    rank: rankRaw,
                    rankTone,
                    isNew: isExplicitNew,
                    isScheduled: detailNote.estProgrammee,
                    scheduledDate: detailNote.datePublication
                });
            });

            const secAvg = calculerMoyennePonderee(
                rows.map((r) => ({moyenne: r.gradeOn20, coefficient: r.coeff}))
            );
            sections.push({
                title,
                coeff: Number.isFinite(coeff) && coeff >= 0 ? coeff : 1,
                average: secAvg,
                rows
            });
        });

        const hasAnyExplicitNew = sections.some((s) => s.rows.some((r) => r.isNew));
        if (selectedLeafHasNew && !hasAnyExplicitNew && maxDateMs > 0) {
            sections.forEach((s) => {
                s.rows.forEach((r) => {
                    if (!r.isScheduled && r.dateMs === maxDateMs) r.isNew = true;
                });
            });
        }

        const subjectAvg = calculerMoyennePonderee(
            sections.map((s) => ({moyenne: s.average, coefficient: s.coeff}))
        );

        return {subjectTitle, average: subjectAvg, sections};
    }

    public refresh(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const detailHeader = document.querySelector('#mainFormDetailNote [id$="listeEvaluation"] h2')
            ?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const ues = this.parseTree(detailHeader);
        const allLeaves = ues.flatMap((u) => u.poles.flatMap((p) => p.items));
        const detailForm = document.getElementById("mainFormDetailNote");
        const activeTabEl = detailForm?.querySelector(".ui-tabmenuitem.ui-state-active a");
        const activeTabText = cleanText(
            activeTabEl?.getAttribute("data-oge-full-label")
            || activeTabEl?.getAttribute("title")
            || activeTabEl?.textContent
        );
        const cleSemestre = activeTabText
            || this.store?.Tabs[this.store.ActiveIndex]?.title
            || "semestre-courant";

        this.suiviNotes.synchroniserCompteursArbreDetails(
            cleSemestre,
            allLeaves.map((l) => ({
                nom: l.name,
                noteCount: l.noteCount,
                hasNewNote: l.hasNewNote
            }))
        );
        const matieresSignaleesGlobales = this.suiviNotes.obtenirMatieresAvecNouvellesNotes(cleSemestre);
        const activesGlobales = this.suiviNotes.obtenirNouvellesNotesActives(cleSemestre);
        const scopeDetailsMatieres = `details-matieres:${cleSemestre}`;

        const estFeuilleSignaleeAvantClic = (leaf: DetailLeafNode): boolean => {
            const cleMat = normaliserCleMatiere(leaf.name);
            if (cleMat !== "" && matieresSignaleesGlobales.has(cleMat)) {
                return true;
            }
            if (!leaf.hasNewNote) {
                return false;
            }
            const empMat = construireEmpreinteMatiereDetail(leaf.name);
            return !this.suiviNotes.estMarqueeVueExplicitement(scopeDetailsMatieres, empMat);
        };

        const hasSelectedInTree = allLeaves.some((l) => l.isSelected);
        if ((!detailHeader || !hasSelectedInTree) && allLeaves.length > 0 && this.autoSelectedForFormKey !== cleSemestre) {
            this.autoSelectedForFormKey = cleSemestre;
            const preferred = allLeaves.find((l) => estFeuilleSignaleeAvantClic(l))
                ?? allLeaves.find((l) => l.noteCount > 0)
                ?? allLeaves[0];
            if (preferred) {
                this.selectedLinkId = preferred.linkId;
                const nativeLink = document.getElementById(preferred.linkId) as HTMLElement | null;
                nativeLink?.click();
            }
        }

        const selectedLeaf = allLeaves.find((l) => l.isSelected);
        const detail = this.parseDetailPanel(Boolean(selectedLeaf?.hasNewNote));
        const panelTitle = detail?.subjectTitle || selectedLeaf?.name || "";
        const scopePanel = `details-panel:${cleSemestre}:${panelTitle || "aucune"}`;
        const selectedCleMatiere = normaliserCleMatiere(panelTitle);
        const notesActivesMatiere = selectedCleMatiere
            ? activesGlobales.filter((n) => n.cleMatiere === selectedCleMatiere)
            : [];

        const entreesPanel: EntreeNoteSuivie[] = [];
        const evalsDatees: EvaluationDatee[] = [];
        const empreintesForceesPanel = new Set<string>();
        const empreinteParEvalRow = new Map<DetailEvalRow, string>();
        const candidatsGradues: Array<{secTitle: string; row: DetailEvalRow; emp: string}> = [];

        if (detail) {
            for (const sec of detail.sections) {
                for (const r of sec.rows) {
                    if (r.isScheduled) continue;
                    const noteTxt = r.rawGrade !== null ? r.rawGrade.toFixed(2) : "N/A";
                    const emp = construireEmpreinteDetail(
                        detail.subjectTitle,
                        sec.title,
                        r.label || "Évaluation",
                        r.dateText,
                        noteTxt
                    );
                    empreinteParEvalRow.set(r, emp);
                    entreesPanel.push({
                        empreinte: emp,
                        libelle: r.label || "Évaluation",
                        matiere: detail.subjectTitle || sec.title,
                        noteTexte: r.bareme !== 20 && r.rawGrade !== null ? `${noteTxt}/${r.bareme}` : `${noteTxt}/20`,
                        linkId: selectedLeaf?.linkId
                    });
                    if (r.isNew) {
                        empreintesForceesPanel.add(emp);
                    }
                    if (r.gradeOn20 !== null) {
                        candidatsGradues.push({secTitle: sec.title, row: r, emp});
                    }
                    if (r.gradeOn20 !== null && r.dateMs > 0) {
                        evalsDatees.push({
                            id: `${emp}|${r.coeff.toFixed(2)}`,
                            dateTexte: r.dateText,
                            timestampMs: r.dateMs,
                            noteSur20: r.gradeOn20,
                            coefficient: r.coeff,
                            matiere: detail.subjectTitle || selectedLeaf?.name || "",
                            libelle: r.label || sec.title || "Évaluation"
                        });
                    }
                }
            }
        }

        if (detail && notesActivesMatiere.length > 0 && candidatsGradues.length > 0) {
            const restants = [...candidatsGradues];
            let matchesGlobaux = 0;

            for (const nn of notesActivesMatiere) {
                if (nn.note === null) continue;
                const noteCible = nn.note;
                const cleSecCible = normaliserCleMatiere(nn.sectionNom);

                let idxMatch = restants.findIndex((c) => {
                    if (c.row.gradeOn20 === null || Math.abs(c.row.gradeOn20 - noteCible) > 0.02) {
                        return false;
                    }
                    if (!cleSecCible) return false;
                    const cleSecRow = normaliserCleMatiere(c.secTitle);
                    const cleLabelRow = normaliserCleMatiere(c.row.label);
                    return cleSecRow === cleSecCible
                        || cleLabelRow === cleSecCible
                        || cleSecRow.includes(cleSecCible)
                        || cleSecCible.includes(cleSecRow);
                });

                if (idxMatch < 0) {
                    idxMatch = restants.findIndex(
                        (c) => c.row.gradeOn20 !== null && Math.abs(c.row.gradeOn20 - noteCible) <= 0.02
                    );
                }

                if (idxMatch >= 0) {
                    const [matched] = restants.splice(idxMatch, 1);
                    empreintesForceesPanel.add(matched.emp);
                    matchesGlobaux++;
                }
            }

            if (matchesGlobaux === 0 && empreintesForceesPanel.size === 0) {
                const candidatsNonVus = candidatsGradues.filter(
                    (c) => !this.suiviNotes.estMarqueeVueExplicitement(scopePanel, c.emp)
                );
                const triesRecents = [...candidatsNonVus].sort((a, b) => b.row.dateMs - a.row.dateMs);
                const nbACibler = Math.min(notesActivesMatiere.length, triesRecents.length);
                for (let i = 0; i < nbACibler; i++) {
                    empreintesForceesPanel.add(triesRecents[i].emp);
                }
            }
        }

        if (evalsDatees.length > 0) {
            this.historiqueMoyennes.enregistrerEvaluationsDatees(cleSemestre, evalsDatees);
        }

        const nouvellesPanel = detail
            ? this.suiviNotes.detecterNouvellesNotes(scopePanel, entreesPanel, empreintesForceesPanel)
            : [];
        const panelUnseenSet = new Set<string>(nouvellesPanel.map(n => n.empreinte));

        const isLeafUnseen = (leaf: DetailLeafNode): boolean => {
            return estFeuilleSignaleeAvantClic(leaf) || (leaf.isSelected && panelUnseenSet.size > 0);
        };

        const newNoteLeaves = allLeaves.filter(l => isLeafUnseen(l));

        this.currentDetailCleSemestre = cleSemestre;
        this.currentDetailScopeMatieres = scopeDetailsMatieres;
        this.currentDetailScopePanel = scopePanel;
        this.currentDetailNewSubjectEmpreintes = newNoteLeaves.map(l => construireEmpreinteMatiereDetail(l.name));
        this.currentDetailNewRowEmpreintes = nouvellesPanel.map(n => n.empreinte);
        this.currentSelectedSubjectTitle = selectedLeaf?.name || detail?.subjectTitle || "";

        simplifierOngletsSemestresNatifs(detailForm);
        const rawTabs = Array.from(document.querySelectorAll("#mainFormDetailNote .ui-tabmenuitem")).map((li, index) => {
            const link = li.querySelector("a");
            const fullLabel = cleanText(
                link?.getAttribute("data-oge-full-label")
                || link?.getAttribute("title")
                || link?.textContent
            ) || `Semestre ${index + 1}`;
            return {
                index,
                fullLabel,
                isActive: li.classList.contains("ui-state-active")
            };
        });
        const shortTabLabels = formaterLibellesSemestresCourts(rawTabs.map(t => t.fullLabel));
        const tabs = rawTabs.map((t, i) => ({
            index: t.index,
            label: shortTabLabels[i] || t.fullLabel,
            fullLabel: t.fullLabel,
            isActive: t.isActive
        }));

        const newNoteLeavesBannerMap = new Map<string, DetailLeafNode>();
        for (const leaf of newNoteLeaves) {
            const cle = normaliserCleMatiere(leaf.name) || leaf.linkId;
            const existante = newNoteLeavesBannerMap.get(cle);
            if (!existante || (!existante.isSelected && leaf.isSelected)) {
                newNoteLeavesBannerMap.set(cle, leaf);
            }
        }
        const newNoteLeavesBanner = Array.from(newNoteLeavesBannerMap.values());

        const avgColor = detail && detail.average !== null ? DOMElementBuilder.GetColor(detail.average) : "Black";
        const avgText = detail && detail.average !== null ? detail.average.toFixed(2) : "N/A";
        const newNotesTotalCount = newNoteLeavesBanner.length > 0 ? newNoteLeavesBanner.length : nouvellesPanel.length;

        this.shell.setSemesterControls(
            rendreSelecteurSemestresHtml(tabs, "switch-detail-tab"),
            (container) => {
                container.querySelectorAll<HTMLElement>('[data-action="switch-detail-tab"]').forEach((btn) => {
                    btn.onclick = () => {
                        const idx = parseInt(btn.dataset.tabIndex ?? "-1", 10);
                        const links = document.querySelectorAll("#mainFormDetailNote .ui-tabmenuitem a");
                        const target = links[idx] as HTMLElement | undefined;
                        if (target) {
                            this.selectedLinkId = "";
                            this.mobileShowDetail = false;
                            this.autoSelectedForFormKey = "";
                            target.click();
                        }
                    };
                });
            }
        );

        this.setHtmlContent(root, `
            <main class="oge-dashboard oge-details-shell" aria-label="Détail des notes par matière">
                <h1 class="oge-sr-only">Détail des notes par matière</h1>
                <div class="oge-dashboard-body oge-details-body">
                    ${newNotesTotalCount > 0 ? `
                        <div class="oge-new-notes-bar" role="region" aria-label="Nouvelles notes">
                            <span class="oge-new-notes-label">Nouvelles notes (${newNotesTotalCount})</span>
                            <div class="oge-new-notes-pills">
                                ${newNoteLeavesBanner.length > 0 ? newNoteLeavesBanner.map((leaf) => `
                                    <div class="oge-new-note-item">
                                        <button type="button" class="oge-new-note-pill ${leaf.isSelected ? "is-active" : ""}" data-action="select-subject" data-link-id="${this.escapeHtml(leaf.linkId)}">
                                            <span class="oge-new-dot" aria-hidden="true"></span>
                                            <span>${this.escapeHtml(leaf.name)}</span>
                                        </button>
                                        <button type="button" class="oge-mark-seen-btn" data-action="mark-detail-subject-seen" data-subject-name="${this.escapeHtml(leaf.name)}" title="Marquer cette matière comme vue" aria-label="Marquer ${this.escapeHtml(leaf.name)} comme vue">Vu</button>
                                    </div>
                                `).join("") : nouvellesPanel.map((nn) => `
                                    <div class="oge-new-note-item">
                                        <span class="oge-new-note-pill is-active">
                                            <span class="oge-new-dot" aria-hidden="true"></span>
                                            <span>${this.escapeHtml(nn.libelle)} · ${this.escapeHtml(nn.noteTexte)}</span>
                                        </span>
                                        <button type="button" class="oge-mark-seen-btn" data-action="mark-detail-eval-seen" data-empreinte="${this.escapeHtml(nn.empreinte)}" title="Marquer cette note comme vue" aria-label="Marquer ${this.escapeHtml(nn.libelle)} comme vue">Vu</button>
                                    </div>
                                `).join("")}
                            </div>
                            <button type="button" class="oge-mark-all-seen-btn" data-action="mark-all-details-seen">
                                Tout marquer comme vu
                            </button>
                        </div>
                    ` : ""}

                    <div class="oge-details-grid ${this.mobileShowDetail ? "is-mobile-detail" : ""}">
                        <aside class="oge-details-sidebar" aria-label="Matières du semestre">
                            ${ues.map((ue, ueIdx) => {
                                const isCollapsed = this.collapsedUEIndices.has(ueIdx);
                                const compNum = inferCompetencyNumber(ue.title, ueIdx);
                                const ueHasNew = ue.poles.some(pole => pole.items.some(item => isLeafUnseen(item)));
                                return `
                                    <div class="oge-details-ue ${isCollapsed ? "is-collapsed" : ""}" data-comp="${compNum}">
                                        <button type="button" class="oge-details-ue-toggle" data-action="toggle-detail-ue" data-ue-index="${ueIdx}" aria-expanded="${!isCollapsed}">
                                            <span class="oge-details-ue-title" title="${this.escapeHtml(ue.title)}">${this.escapeHtml(ue.title)}</span>
                                            <span class="oge-details-ue-meta">
                                                ${ueHasNew ? `<span class="oge-new-badge">Nouvelle</span>` : ""}
                                                <span class="oge-details-chevron" aria-hidden="true">▾</span>
                                            </span>
                                        </button>
                                        ${!isCollapsed ? `
                                            <div class="oge-details-ue-body">
                                                ${ue.poles.map((pole) => `
                                                    <div class="oge-details-pole is-${pole.pole}">
                                                        <div class="oge-details-pole-title">${pole.pole === "sae" ? "SAÉ" : "Ressources"}</div>
                                                        <div class="oge-details-subject-list">
                                                            ${pole.items.map((item) => {
                                                                const itemHasNew = isLeafUnseen(item);
                                                                return `
                                                                    <button type="button" class="oge-details-subject ${item.isSelected ? "is-selected" : ""} ${item.noteCount === 0 ? "is-empty" : ""} ${itemHasNew ? "has-new" : ""}" data-action="select-subject" data-link-id="${this.escapeHtml(item.linkId)}" title="${this.escapeHtml(item.name)}">
                                                                        <span class="oge-details-subject-name">${this.escapeHtml(item.name)}</span>
                                                                        <span class="oge-details-subject-right">
                                                                            ${itemHasNew ? `<span class="oge-new-badge">Nouvelle</span>` : ""}
                                                                            ${item.noteCount > 0 ? `<span class="oge-details-count">${item.noteCount}</span>` : ""}
                                                                        </span>
                                                                    </button>
                                                                `;
                                                            }).join("")}
                                                        </div>
                                                    </div>
                                                `).join("")}
                                            </div>
                                        ` : ""}
                                    </div>
                                `;
                            }).join("")}
                        </aside>

                        <section class="oge-details-main" aria-label="Détail des évaluations">
                            <button type="button" class="oge-details-back-btn" data-action="mobile-back-subjects">
                                ← Matières
                            </button>

                            ${detail ? `
                                <div class="oge-details-card">
                                    <div class="oge-details-card-header">
                                        <h2 class="oge-details-subject-heading">${this.escapeHtml(detail.subjectTitle)}</h2>
                                        <span class="oge-ue-badge ${avgColor}">${avgText}</span>
                                    </div>

                                    ${detail.sections.length > 0 ? `
                                        <div class="oge-details-sections">
                                            ${detail.sections.map((sec) => {
                                                const sColor = sec.average !== null ? DOMElementBuilder.GetColor(sec.average) : "Black";
                                                const sAvg = sec.average !== null ? sec.average.toFixed(2) : "N/A";
                                                return `
                                                    <div class="oge-details-section">
                                                        <div class="oge-details-section-head">
                                                            <span class="oge-details-section-title">${this.escapeHtml(sec.title)}</span>
                                                            <div class="oge-details-section-right">
                                                                <span class="oge-note-coeff-badge">x${parseFloat(sec.coeff.toFixed(2))}</span>
                                                                <span class="oge-res-avg ${sColor}">${sAvg}</span>
                                                            </div>
                                                        </div>
                                                        <div class="oge-details-eval-list">
                                                            ${sec.rows.map((r) => {
                                                                const gColor = r.gradeOn20 !== null ? DOMElementBuilder.GetColor(r.gradeOn20) : "Black";
                                                                const gText = r.rawGrade !== null ? r.rawGrade.toFixed(2) : "N/A";
                                                                const showBareme = r.bareme !== 20 && r.rawGrade !== null;
                                                                const scheduledLabel = r.scheduledDate ? `Programmée (${r.scheduledDate})` : "Programmée";
                                                                const rowEmp = empreinteParEvalRow.get(r) ?? "";
                                                                const rowIsUnseen = Boolean(rowEmp && panelUnseenSet.has(rowEmp));
                                                                return `
                                                                    <div class="oge-details-eval-row ${rowIsUnseen ? "is-new-eval" : ""}">
                                                                        <div class="oge-details-eval-left">
                                                                            <div class="oge-details-eval-title-row">
                                                                                <span class="oge-details-eval-label">${this.escapeHtml(r.label || "Évaluation")}</span>
                                                                                ${rowIsUnseen ? `
                                                                                    <span class="oge-new-badge">Nouvelle</span>
                                                                                    <button type="button" class="oge-mark-seen-btn" data-action="mark-detail-eval-seen" data-empreinte="${this.escapeHtml(rowEmp)}" title="Marquer cette note comme vue" aria-label="Marquer ${this.escapeHtml(r.label || "cette note")} comme vue">Vu</button>
                                                                                ` : ""}
                                                                                ${r.isScheduled ? `<span class="oge-scheduled-badge">${this.escapeHtml(scheduledLabel)}</span>` : ""}
                                                                            </div>
                                                                            ${r.dateText ? `<span class="oge-details-eval-date">${this.escapeHtml(r.dateText)}</span>` : ""}
                                                                        </div>
                                                                        <div class="oge-details-eval-right">
                                                                            ${r.rank ? `<span class="oge-details-rank tone-${r.rankTone}">${this.escapeHtml(r.rank)}</span>` : ""}
                                                                            <span class="oge-note-coeff-badge">x${parseFloat(r.coeff.toFixed(2))}</span>
                                                                            <span class="oge-note-grade-val ${gColor}">${gText}${showBareme ? `<small>/${parseFloat(r.bareme.toFixed(1))}</small>` : ""}</span>
                                                                        </div>
                                                                    </div>
                                                                `;
                                                            }).join("")}
                                                        </div>
                                                    </div>
                                                `;
                                            }).join("")}
                                        </div>
                                    ` : `
                                        <div class="oge-details-empty">Aucune note saisie pour cette matière.</div>
                                    `}
                                </div>
                            ` : `
                                <div class="oge-details-card">
                                    <div class="oge-details-empty">Sélectionnez une matière pour afficher ses notes détaillées.</div>
                                </div>
                            `}
                        </section>
                    </div>
                </div>
            </main>
            <div class="oge-credit-footer">OGE Parser — Projet original par Helix (helix7090) · Développé par Joachim (FreezWRLD)</div>
        `);

        this.bindEvents(root);
    }

    private bindEvents(root: HTMLElement): void {
        root.querySelectorAll<HTMLElement>('[data-action="toggle-detail-ue"]').forEach((btn) => {
            btn.onclick = () => {
                const idx = parseInt(btn.dataset.ueIndex ?? "-1", 10);
                if (idx < 0) return;
                if (this.collapsedUEIndices.has(idx)) this.collapsedUEIndices.delete(idx);
                else this.collapsedUEIndices.add(idx);
                this.refresh();
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="select-subject"]').forEach((btn) => {
            btn.onclick = () => {
                const linkId = btn.dataset.linkId ?? "";
                if (!linkId) return;
                this.selectedLinkId = linkId;
                this.mobileShowDetail = true;
                const nativeLink = document.getElementById(linkId) as HTMLElement | null;
                nativeLink?.click();
                this.refresh();
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="mark-detail-eval-seen"]').forEach((btn) => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const empreinte = btn.dataset.empreinte ?? "";
                if (!empreinte) return;
                this.suiviNotes.marquerVue(this.currentDetailScopePanel, empreinte);
                const restantes = this.currentDetailNewRowEmpreintes.filter(emp => emp !== empreinte);
                if (restantes.length === 0 && this.currentSelectedSubjectTitle) {
                    this.suiviNotes.marquerVue(
                        this.currentDetailScopeMatieres,
                        construireEmpreinteMatiereDetail(this.currentSelectedSubjectTitle)
                    );
                    if (this.currentDetailCleSemestre) {
                        this.suiviNotes.marquerMatiereVue(
                            this.currentDetailCleSemestre,
                            this.currentSelectedSubjectTitle
                        );
                    }
                }
                this.refresh();
            };
        });

        root.querySelectorAll<HTMLElement>('[data-action="mark-detail-subject-seen"]').forEach((btn) => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const subjectName = btn.dataset.subjectName ?? "";
                if (!subjectName) return;
                this.suiviNotes.marquerVue(
                    this.currentDetailScopeMatieres,
                    construireEmpreinteMatiereDetail(subjectName)
                );
                const cleSubject = normaliserCleMatiere(subjectName);
                if (this.currentDetailCleSemestre) {
                    this.suiviNotes.marquerMatiereVue(this.currentDetailCleSemestre, subjectName);
                }
                const estMatiereSelectionnee = subjectName === this.currentSelectedSubjectTitle
                    || (cleSubject !== "" && cleSubject === normaliserCleMatiere(this.currentSelectedSubjectTitle));
                if (estMatiereSelectionnee && this.currentDetailNewRowEmpreintes.length > 0) {
                    this.suiviNotes.marquerToutesVues(this.currentDetailScopePanel, this.currentDetailNewRowEmpreintes);
                }
                this.refresh();
            };
        });

        const markAllDetailsBtn = root.querySelector('[data-action="mark-all-details-seen"]') as HTMLElement | null;
        if (markAllDetailsBtn) {
            markAllDetailsBtn.onclick = (e) => {
                e.stopPropagation();
                this.suiviNotes.marquerToutesVues(
                    this.currentDetailScopeMatieres,
                    this.currentDetailNewSubjectEmpreintes
                );
                this.suiviNotes.marquerToutesVues(
                    this.currentDetailScopePanel,
                    this.currentDetailNewRowEmpreintes
                );
                if (this.currentDetailCleSemestre) {
                    const clesRestantes = this.suiviNotes
                        .obtenirNouvellesNotesActives(this.currentDetailCleSemestre)
                        .map(n => n.empreinte);
                    this.suiviNotes.marquerSemestreToutVu(this.currentDetailCleSemestre, clesRestantes);
                }
                this.refresh();
            };
        }

        const backBtn = root.querySelector('[data-action="mobile-back-subjects"]') as HTMLElement | null;
        if (backBtn) {
            backBtn.onclick = () => {
                this.mobileShowDetail = false;
                this.refresh();
            };
        }
    }
}
