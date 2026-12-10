import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";

type ThemeMode = "dark" | "light";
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
    rawGrade: number;
    bareme: number;
    gradeOn20: number;
    coeff: number;
    rank: string;
    rankTone: RankTone;
    isNew: boolean;
}

interface DetailSection {
    title: string;
    coeff: number;
    average: number;
    rows: DetailEvalRow[];
}

interface DetailPanelData {
    subjectTitle: string;
    average: number;
    sections: DetailSection[];
}

/**
 * Interface Max pour la page Détail des Notes (detailsEtu.xhtml)
 * avec détection des "(nouvelle note)" et mise en page compacte desktop + mobile.
 */
export class DetailsPageView {
    private static instance: DetailsPageView | null = null;
    private readonly ROOT_ID = "oge-details-root";
    private readonly HEADER_SELECTOR_ID = "oge-header-view-selector";
    private readonly strategy = new FixedCalculationStrategy();

    private currentViewMode: DetailsViewMode = "max";
    private currentThemeMode: ThemeMode = "dark";
    private selectedLinkId: string = "";
    private mobileShowDetail: boolean = false;
    private collapsedUEIndices: Set<number> = new Set<number>();
    private autoSelectedForFormKey: string = "";

    public static SetupWithAjaxObserver(): void {
        if (!DetailsPageView.instance) {
            DetailsPageView.instance = new DetailsPageView();
        } else {
            DetailsPageView.instance.refresh();
        }

        const observeTarget = document.querySelector(".layout-content") ?? document.body;
        if (observeTarget && typeof MutationObserver !== "undefined") {
            let debounceTimer: number | undefined;
            const observer = new MutationObserver((mutations) => {
                const relevant = mutations.some((m) => {
                    if (m.target instanceof HTMLElement && m.target.closest("#oge-details-root, #oge-header-view-selector")) {
                        return false;
                    }
                    return Array.from(m.addedNodes).some((n) =>
                        n instanceof HTMLElement
                        && !n.closest("#oge-details-root, #oge-header-view-selector")
                    );
                });
                if (!relevant) return;

                window.clearTimeout(debounceTimer);
                debounceTimer = window.setTimeout(() => DetailsPageView.instance?.refresh(), 80);
            });
            observer.observe(observeTarget, {childList: true, subtree: true});
        }
    }

    private constructor() {
        if (typeof localStorage !== "undefined") {
            const savedView = localStorage.getItem("oge_details_view");
            if (savedView === "max" || savedView === "native") {
                this.currentViewMode = savedView;
            }
            const savedTheme = localStorage.getItem("oge_selected_theme");
            if (savedTheme === "dark" || savedTheme === "light") {
                this.currentThemeMode = savedTheme;
            }
        }
        this.init();
    }

    private getOverlayMountTarget(): HTMLElement {
        return (document.querySelector(".layout-main") as HTMLElement | null) ?? document.body;
    }

    private init(): void {
        const mountTarget = this.getOverlayMountTarget();
        if (!document.getElementById(this.ROOT_ID)) {
            const root = document.createElement("div");
            root.id = this.ROOT_ID;
            mountTarget.appendChild(root);
        }

        this.adjustTopPosition();
        this.injectHeaderSelector();
        this.applyThemeMode(this.currentThemeMode);
        this.applyViewMode(this.currentViewMode);
        this.refresh();
    }

    private adjustTopPosition(): void {
        const logo = document.querySelector('img[src*="logo"], img[src*="iut"], img[alt*="logo"], img[alt*="iut"]');
        const headerEl = (logo?.closest('.layout-topbar, .ui-layout-north, header, nav')
            ?? document.querySelector('.layout-topbar, .ui-layout-north')) as HTMLElement | null;
        const headerHeight = headerEl ? Math.round(headerEl.getBoundingClientRect().height) : 64;
        if (headerHeight > 0) {
            document.documentElement.style.setProperty("--oge-header-height", `${headerHeight}px`);
        }
    }

    private setHtmlContent(target: HTMLElement, html: string): void {
        const parsed = new DOMParser().parseFromString(html, "text/html");
        target.replaceChildren(...Array.from(parsed.body.childNodes));
    }

    private escapeHtml(text: string): string {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    private injectHeaderSelector(): void {
        let selector = document.getElementById(this.HEADER_SELECTOR_ID);
        if (!selector) {
            selector = document.createElement("div");
            selector.id = this.HEADER_SELECTOR_ID;
            selector.className = "oge-header-controls";
            this.getOverlayMountTarget().appendChild(selector);
        }
        this.updateHeaderSelectorDOM(selector);
    }

    private updateHeaderSelectorDOM(selector: HTMLElement): void {
        this.setHtmlContent(selector, `
            <div class="oge-header-view-selector">
                <button id="oge-details-btn-max" class="oge-header-view-btn ${this.currentViewMode === "max" ? "is-active" : ""}" type="button">
                    <span>Max</span>
                </button>
                <button id="oge-details-btn-native" class="oge-header-view-btn ${this.currentViewMode === "native" ? "is-active" : ""}" type="button">
                    <span>Natif</span>
                </button>
            </div>
            <div class="oge-header-view-selector">
                <button id="oge-theme-btn-light" class="oge-header-view-btn ${this.currentThemeMode === "light" ? "is-active" : ""}" type="button">
                    <span>Clair</span>
                </button>
                <button id="oge-theme-btn-dark" class="oge-header-view-btn ${this.currentThemeMode === "dark" ? "is-active" : ""}" type="button">
                    <span>Sombre</span>
                </button>
            </div>
        `);

        const btnMax = selector.querySelector("#oge-details-btn-max") as HTMLElement | null;
        const btnNative = selector.querySelector("#oge-details-btn-native") as HTMLElement | null;
        const btnLight = selector.querySelector("#oge-theme-btn-light") as HTMLElement | null;
        const btnDark = selector.querySelector("#oge-theme-btn-dark") as HTMLElement | null;

        if (btnMax) btnMax.onclick = () => this.applyViewMode("max");
        if (btnNative) btnNative.onclick = () => this.applyViewMode("native");
        if (btnLight) btnLight.onclick = () => this.applyThemeMode("light");
        if (btnDark) btnDark.onclick = () => this.applyThemeMode("dark");
    }

    private applyViewMode(mode: DetailsViewMode): void {
        this.currentViewMode = mode;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("oge_details_view", mode);
        }

        const isMax = mode === "max";
        const root = document.getElementById(this.ROOT_ID);
        if (root) {
            root.style.display = isMax ? "block" : "none";
        }
        document.body.classList.toggle("oge-details-native", !isMax);
        document.body.style.overflow = isMax ? "hidden" : "";

        const selector = document.getElementById(this.HEADER_SELECTOR_ID);
        if (selector) this.updateHeaderSelectorDOM(selector);
    }

    private applyThemeMode(mode: ThemeMode): void {
        this.currentThemeMode = mode;
        if (typeof localStorage !== "undefined") {
            localStorage.setItem("oge_selected_theme", mode);
        }

        document.body.classList.toggle("oge-theme-dark", mode === "dark");
        document.body.classList.toggle("oge-theme-light", mode === "light");

        const selector = document.getElementById(this.HEADER_SELECTOR_ID);
        if (selector) this.updateHeaderSelectorDOM(selector);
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
        if (!span) return "Neutral";
        const s = (span.getAttribute("style") ?? "").toLowerCase();
        if (/00cc00|0,\s*204,\s*0/.test(s)) return "Green";
        if (/cccc00|204,\s*204,\s*0/.test(s)) return "Yellow";
        if (/ff7f00|255,\s*127,\s*0|ff8e4d/.test(s)) return "Orange";
        if (/ee0000|238,\s*0,\s*0|ff0000|255,\s*0,\s*0/.test(s)) return "Red";
        return "Neutral";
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

                const dateRaw = tds[0].textContent?.replace(/\s+/g, " ").trim() ?? "";
                const dateMatch = dateRaw.match(/\d{2}\/\d{2}\/\d{4}/);
                const dateText = dateMatch ? dateMatch[0] : dateRaw.replace(/^Examen du\s*/i, "").trim();
                const dateMs = this.parseDateMs(dateText);
                if (dateMs > maxDateMs) maxDateMs = dateMs;

                const label = tds[1]?.textContent?.replace(/\s+/g, " ").trim() ?? "";
                const gradeCellText = tds[2]?.textContent?.replace(/\s+/g, " ").trim() ?? "";
                const gradeMatch = gradeCellText.match(/(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?))?/);
                const rawGrade = gradeMatch ? parseFloat(gradeMatch[1].replace(",", ".")) : NaN;
                const bareme = gradeMatch && gradeMatch[2] ? parseFloat(gradeMatch[2].replace(",", ".")) : 20;
                const gradeOn20 = !isNaN(rawGrade) && bareme > 0 ? (rawGrade / bareme) * 20 : NaN;

                const coefText = tds[3]?.textContent?.replace(/\s+/g, " ").trim() ?? "";
                const coefMatch = coefText.match(/(\d+(?:[.,]\d+)?)/);
                const rowCoeff = coefMatch ? parseFloat(coefMatch[1].replace(",", ".")) : 1;

                const rankCell = tds[4];
                const rankSpan = rankCell?.querySelector('span[style*="bold"], span:last-of-type') as HTMLElement | null;
                const rankRaw = rankCell?.textContent?.replace(/Rang/i, "").replace(/\s+/g, " ").trim() ?? "";
                const rankTone = this.detectRankTone(rankSpan);

                const rowHtmlText = tr.textContent ?? "";
                const isExplicitNew = /nouvelle\s+note|nouveau/i.test(rowHtmlText);

                rows.push({
                    dateText,
                    dateMs,
                    label,
                    rawGrade,
                    bareme,
                    gradeOn20,
                    coeff: !isNaN(rowCoeff) && rowCoeff > 0 ? rowCoeff : 1,
                    rank: rankRaw,
                    rankTone,
                    isNew: isExplicitNew
                });
            });

            const secAvg = this.strategy.calculateSectionAverage(
                rows.map((r) => ({grade: r.gradeOn20, coefficient: r.coeff}))
            );
            sections.push({
                title,
                coeff: !isNaN(coeff) && coeff > 0 ? coeff : 1,
                average: secAvg,
                rows
            });
        });

        const hasAnyExplicitNew = sections.some((s) => s.rows.some((r) => r.isNew));
        if (selectedLeafHasNew && !hasAnyExplicitNew && maxDateMs > 0) {
            sections.forEach((s) => {
                s.rows.forEach((r) => {
                    if (r.dateMs === maxDateMs) r.isNew = true;
                });
            });
        }

        const subjectAvg = this.strategy.calculateResourceAverage(
            sections.map((s) => ({average: s.average, coefficient: s.coeff}))
        );

        return {subjectTitle, average: subjectAvg, sections};
    }

    private refresh(): void {
        const root = document.getElementById(this.ROOT_ID);
        if (!root) return;

        const detailHeader = document.querySelector('#mainFormDetailNote [id$="listeEvaluation"] h2')
            ?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const ues = this.parseTree(detailHeader);
        const allLeaves = ues.flatMap((u) => u.poles.flatMap((p) => p.items));
        const activeTabText = document.querySelector("#mainFormDetailNote .ui-tabmenuitem.ui-state-active a")
            ?.textContent?.trim() ?? "default";

        const hasSelectedInTree = allLeaves.some((l) => l.isSelected);
        if ((!detailHeader || !hasSelectedInTree) && allLeaves.length > 0 && this.autoSelectedForFormKey !== activeTabText) {
            this.autoSelectedForFormKey = activeTabText;
            const preferred = allLeaves.find((l) => l.hasNewNote)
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
        const newNoteLeaves = allLeaves.filter((l) => l.hasNewNote);

        const tabs = Array.from(document.querySelectorAll("#mainFormDetailNote .ui-tabmenuitem")).map((li, index) => ({
            index,
            label: li.querySelector("a")?.textContent?.trim() ?? `Semestre ${index + 1}`,
            isActive: li.classList.contains("ui-state-active")
        }));

        const avgColor = detail && !isNaN(detail.average) ? DOMElementBuilder.GetColor(detail.average) : "Black";
        const avgText = detail && !isNaN(detail.average) ? detail.average.toFixed(2) : "N/A";

        this.setHtmlContent(root, `
            <div class="oge-dashboard oge-details-shell">
                <div class="oge-dashboard-body oge-details-body">
                    ${tabs.length > 0 ? `
                        <div class="oge-semester-tabs">
                            ${tabs.map((t) => `
                                <button type="button" class="oge-semester-tab ${t.isActive ? "is-active" : ""}" data-action="switch-detail-tab" data-tab-index="${t.index}">
                                    ${this.escapeHtml(t.label)}
                                </button>
                            `).join("")}
                        </div>
                    ` : ""}

                    ${newNoteLeaves.length > 0 ? `
                        <div class="oge-new-notes-bar" role="region" aria-label="Nouvelles notes">
                            <span class="oge-new-notes-label">Nouvelles notes (${newNoteLeaves.length})</span>
                            <div class="oge-new-notes-pills">
                                ${newNoteLeaves.map((leaf) => `
                                    <button type="button" class="oge-new-note-pill ${leaf.isSelected ? "is-active" : ""}" data-action="select-subject" data-link-id="${this.escapeHtml(leaf.linkId)}">
                                        <span class="oge-new-dot" aria-hidden="true"></span>
                                        <span>${this.escapeHtml(leaf.name)}</span>
                                    </button>
                                `).join("")}
                            </div>
                        </div>
                    ` : ""}

                    <div class="oge-details-grid ${this.mobileShowDetail ? "is-mobile-detail" : ""}">
                        <aside class="oge-details-sidebar" aria-label="Matières du semestre">
                            ${ues.map((ue, ueIdx) => {
                                const isCollapsed = this.collapsedUEIndices.has(ueIdx);
                                return `
                                    <div class="oge-details-ue ${isCollapsed ? "is-collapsed" : ""}">
                                        <button type="button" class="oge-details-ue-toggle" data-action="toggle-detail-ue" data-ue-index="${ueIdx}">
                                            <span class="oge-details-ue-title" title="${this.escapeHtml(ue.title)}">${this.escapeHtml(ue.title)}</span>
                                            <span class="oge-details-ue-meta">
                                                ${ue.hasNewNote ? `<span class="oge-new-badge">Nouvelle</span>` : ""}
                                                <span class="oge-details-chevron">▾</span>
                                            </span>
                                        </button>
                                        ${!isCollapsed ? `
                                            <div class="oge-details-ue-body">
                                                ${ue.poles.map((pole) => `
                                                    <div class="oge-details-pole is-${pole.pole}">
                                                        <div class="oge-details-pole-title">${pole.pole === "sae" ? "SAÉ" : "Ressources"}</div>
                                                        <div class="oge-details-subject-list">
                                                            ${pole.items.map((item) => `
                                                                <button type="button" class="oge-details-subject ${item.isSelected ? "is-selected" : ""} ${item.noteCount === 0 ? "is-empty" : ""} ${item.hasNewNote ? "has-new" : ""}" data-action="select-subject" data-link-id="${this.escapeHtml(item.linkId)}" title="${this.escapeHtml(item.name)}">
                                                                    <span class="oge-details-subject-name">${this.escapeHtml(item.name)}</span>
                                                                    <span class="oge-details-subject-right">
                                                                        ${item.hasNewNote ? `<span class="oge-new-badge">Nouvelle</span>` : ""}
                                                                        ${item.noteCount > 0 ? `<span class="oge-details-count">${item.noteCount}</span>` : ""}
                                                                    </span>
                                                                </button>
                                                            `).join("")}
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
                                                const sColor = !isNaN(sec.average) ? DOMElementBuilder.GetColor(sec.average) : "Black";
                                                const sAvg = !isNaN(sec.average) ? sec.average.toFixed(2) : "N/A";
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
                                                                const gColor = !isNaN(r.gradeOn20) ? DOMElementBuilder.GetColor(r.gradeOn20) : "Black";
                                                                const gText = !isNaN(r.rawGrade) ? r.rawGrade.toFixed(2) : "N/A";
                                                                const showBareme = r.bareme !== 20 && !isNaN(r.rawGrade);
                                                                return `
                                                                    <div class="oge-details-eval-row ${r.isNew ? "is-new-eval" : ""}">
                                                                        <div class="oge-details-eval-left">
                                                                            <div class="oge-details-eval-title-row">
                                                                                <span class="oge-details-eval-label">${this.escapeHtml(r.label || "Évaluation")}</span>
                                                                                ${r.isNew ? `<span class="oge-new-badge">Nouvelle</span>` : ""}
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
            </div>
            <div class="oge-credit-footer">OGE Parser - By Joachim ft helix7090</div>
        `);

        this.bindEvents(root);
    }

    private bindEvents(root: HTMLElement): void {
        root.querySelectorAll<HTMLElement>('[data-action="switch-detail-tab"]').forEach((btn) => {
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

        const backBtn = root.querySelector('[data-action="mobile-back-subjects"]') as HTMLElement | null;
        if (backBtn) {
            backBtn.onclick = () => {
                this.mobileShowDetail = false;
                this.refresh();
            };
        }
    }
}
