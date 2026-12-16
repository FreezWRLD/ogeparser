import {cleanText, escapeHtml, setHtmlContent, simplifierOngletsSemestresNatifs} from "./DomUtils";
import {SemesterStore} from "./SemesterStore";

interface AbsSummary {
    absTotalHours: number;
    absJustifiedHours: number;
    absUnjustifiedHours: number;
    absTotalCount: number;
    absJustifiedCount: number;
    absUnjustifiedCount: number;
    lateTotal: number;
    lateJustified: number;
    lateUnjustified: number;
}

const MOTIF_BONUS = /\b(bonus|b2e|suaps|engagement)\b/i;

function fmtHours(h: number): string {
    const rounded = Math.round(h * 100) / 100;
    const whole = Math.floor(rounded);
    const mins = Math.round((rounded - whole) * 60);
    if (mins === 0) return `${whole}h`;
    if (mins === 60) return `${whole + 1}h`;
    return `${whole}h${String(mins).padStart(2, "0")}`;
}

function parseRowDurationHours(tr: Element): number {
    const text = tr.textContent?.replace(/\s+/g, " ") ?? "";
    const match = text.match(/de\s+(\d{1,2}):(\d{2})\s+à\s+(\d{1,2}):(\d{2})/i);
    if (!match) {
        return 0;
    }
    const startMin = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
    const endMin = parseInt(match[3], 10) * 60 + parseInt(match[4], 10);
    return endMin > startMin ? (endMin - startMin) / 60 : 0;
}

function isRowJustified(tr: Element): boolean {
    const firstCell = tr.querySelector("td");
    const style = (firstCell?.getAttribute("style") || "").toUpperCase();
    let result = false;
    if (style.includes("EDFDF6")) {
        result = true;
    } else if (!style.includes("FFCFBA")) {
        const lastText = tr.lastElementChild?.textContent?.trim() || "";
        result = Boolean(lastText && !/^aucun$/i.test(lastText));
    }
    return result;
}

function detectBonusForActiveTab(store: SemesterStore): string | null {
    const activeLink = document.querySelector("#ficheEtudiantForm .ui-tabmenuitem.ui-state-active a");
    const activeTabTitle = cleanText(
        activeLink?.getAttribute("data-oge-full-label")
        || activeLink?.getAttribute("title")
        || activeLink?.textContent
    );
    const semMatch = activeTabTitle.match(/(?:Semestre|\bS)\s*(\d+)/i);
    const semNum = semMatch ? parseInt(semMatch[1], 10) : null;
    const cached = semNum ? Object.values(store.CachedSemesters).find(s => s.semester === semNum) : undefined;

    let bonus: string | null = null;
    if (cached) {
        for (const ue of cached.ues) {
            const resMatch = ue.resources.find(r => MOTIF_BONUS.test(r.name));
            if (MOTIF_BONUS.test(ue.name)) {
                bonus = "Bonus détecté";
                break;
            }
            if (resMatch) {
                bonus = resMatch.name;
                break;
            }
        }
    }
    return bonus;
}

/**
 * Enrichit la page Assiduité (absencesEtu.xhtml) avec un récapitulatif heures/retards,
 * un statut Bonus/Malus (Article 15) et la coloration des lignes pour les thèmes sombre et clair.
 */
export class AbsencesPageView {
    private static readonly RECAP_ID = "oge-abs-recap";
    private readonly store: SemesterStore;

    /**
     * Monte l'enrichissement de la page Assiduité avec le `SemesterStore` injecté.
     *
     * @param store Gestionnaire multi-semestres partagé.
     */
    public static SetupWithAjaxObserver(store: SemesterStore): AbsencesPageView {
        const view = new AbsencesPageView(store);
        view.init();
        return view;
    }

    /**
     * Crée un contrôleur d'affichage des absences avec le store injecté (DIP).
     *
     * @param store Gestionnaire des semestres persistés.
     */
    public constructor(store: SemesterStore) {
        this.store = store;
    }

    private init(): void {
        document.body.classList.add("oge-native-page", "oge-absences-page");

        const render = (): void => {
            simplifierOngletsSemestresNatifs(document.getElementById("ficheEtudiantForm"));
            const panel = document.getElementById("ficheEtudiantForm:panel");
            if (panel) {
                this.annotateAndRender(panel);
            }
        };

        render();
        this.store.onChange(() => render());

        const form = document.getElementById("ficheEtudiantForm") ?? document.body;
        if (form && typeof MutationObserver !== "undefined") {
            let timer: number | undefined;
            const obs = new MutationObserver((mutations) => {
                const relevant = mutations.some(m =>
                    !(m.target instanceof HTMLElement && m.target.closest(`#${AbsencesPageView.RECAP_ID}, #oge-shell-root`))
                );
                if (relevant) {
                    window.clearTimeout(timer);
                    timer = window.setTimeout(() => render(), 60);
                }
            });
            obs.observe(form, {childList: true, subtree: true});
        }
    }

    private annotateAndRender(panel: HTMLElement): void {
        const summary: AbsSummary = {
            absTotalHours: 0,
            absJustifiedHours: 0,
            absUnjustifiedHours: 0,
            absTotalCount: 0,
            absJustifiedCount: 0,
            absUnjustifiedCount: 0,
            lateTotal: 0,
            lateJustified: 0,
            lateUnjustified: 0
        };

        panel.querySelectorAll("fieldset").forEach((fs) => {
            const legend = fs.querySelector("legend")?.textContent?.trim().toLowerCase() ?? "";
            const isAbs = legend.includes("absence");
            const isLate = legend.includes("retard");
            if (isAbs || isLate) {
                fs.querySelectorAll("tbody tr").forEach((tr) => {
                    const cells = tr.querySelectorAll("td");
                    if (!tr.classList.contains("ui-datatable-empty-message") && cells.length >= 2) {
                        const justified = isRowJustified(tr);
                        tr.setAttribute("data-oge-abs", justified ? "justified" : "unjustified");
                        cells.forEach((td) => {
                            td.style.removeProperty("background-color");
                            td.style.removeProperty("color");
                        });

                        if (isAbs) {
                            const hrs = parseRowDurationHours(tr);
                            summary.absTotalCount++;
                            summary.absTotalHours += hrs;
                            if (justified) {
                                summary.absJustifiedCount++;
                                summary.absJustifiedHours += hrs;
                            } else {
                                summary.absUnjustifiedCount++;
                                summary.absUnjustifiedHours += hrs;
                            }
                        } else if (isLate) {
                            summary.lateTotal++;
                            if (justified) summary.lateJustified++;
                            else summary.lateUnjustified++;
                        }
                    }
                });
            }
        });

        const bonusFound = detectBonusForActiveTab(this.store);
        const unj = summary.absUnjustifiedHours;

        let badgeClass = "is-neutral";
        let badgeLabel = "Aucun malus · Aucun bonus";
        if (unj > 20) {
            badgeClass = "is-danger";
            badgeLabel = "Malus -5% · Risque réorientation";
        } else if (unj >= 20) {
            badgeClass = "is-danger";
            badgeLabel = "Malus -5% (bonus bloqué)";
        } else if (unj >= 10) {
            badgeClass = "is-warning";
            badgeLabel = "Malus -2% (bonus bloqué)";
        } else if (bonusFound) {
            badgeClass = "is-valid";
            badgeLabel = `Bonus actif (${bonusFound})`;
        }

        const regulationTooltip =
            "Article 15 (par semestre) : < 10h injustifiées = aucun malus ; ≥ 10h = -2% ; ≥ 20h = -5% ; > 20h = risque de réorientation. Un malus bloque tout bonus (B2E jusqu'à +5% ou SUAPS, non cumulables).";

        let recap = document.getElementById(AbsencesPageView.RECAP_ID);
        if (!recap) {
            recap = document.createElement("div");
            recap.id = AbsencesPageView.RECAP_ID;
            recap.className = "oge-abs-recap";
            panel.prepend(recap);
        }

        setHtmlContent(recap, `
            <div class="oge-abs-card">
                <div class="oge-abs-card-label">Absences</div>
                <div class="oge-abs-card-main">${fmtHours(summary.absTotalHours)} <small>(${summary.absTotalCount})</small></div>
                <div class="oge-abs-card-sub">
                    <span class="is-ok">Justifiées : <b>${fmtHours(summary.absJustifiedHours)}</b> (${summary.absJustifiedCount})</span>
                    <span class="is-bad">Injustifiées : <b>${fmtHours(summary.absUnjustifiedHours)}</b> (${summary.absUnjustifiedCount})</span>
                </div>
            </div>
            <div class="oge-abs-card">
                <div class="oge-abs-card-label">Retards</div>
                <div class="oge-abs-card-main">${summary.lateTotal}</div>
                <div class="oge-abs-card-sub">
                    <span class="is-ok">Justifiés : <b>${summary.lateJustified}</b></span>
                    <span class="is-bad">Injustifiés : <b>${summary.lateUnjustified}</b></span>
                </div>
            </div>
            <div class="oge-abs-status-wrap">
                <div class="oge-abs-status ${badgeClass}" title="${escapeHtml(regulationTooltip)}">
                    <span>${escapeHtml(badgeLabel)}</span>
                </div>
                <span class="oge-abs-hint" title="${escapeHtml(regulationTooltip)}">Règlement Art. 15 · B2E / SUAPS</span>
            </div>
        `);
    }
}
