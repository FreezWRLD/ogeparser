/**
 * Générateur de la vue Parcours et comparaisons inter-semestres (S1 à S6).
 * Réutilise `DOMElementBuilder.GetColor` (classification `Green`/`Orange`/`Red`/`Black`)
 * issu de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {DOMElementBuilder} from "../../core/view/DOMElementBuilder";
import {
    INFO_COMPETENCE_TERMINALE_BUT2,
    INFO_VALIDATION_STRICTE_BUT3,
    REGLES_BUT_PAR_DEFAUT
} from "../../core/model/validation/ReglesValidationBUT";
import {escapeHtml} from "./DomUtils";
import {JourneyData, JourneySlot, StoredTabInfo} from "./SemesterStore";
import {PointCompetenceRadar, rendreContenuRadarCompetences} from "./views/SchemaRadarCompetences";

const COMPETENCES_TERMINALES_BUT2 = REGLES_BUT_PAR_DEFAUT.competencesTerminalesParAnnee.get(2) ?? new Set<number>();

const LIBELLES_ETAT_NOEUD: Record<JourneySlot["state"], string> = {
    final: "Terminé",
    ongoing: "En cours",
    missing: "À synchro",
    future: "À venir"
};

function fmt(v: number | null): string {
    return v !== null && Number.isFinite(v) ? v.toFixed(2) : "–";
}

function fmtSigned(d: number): string {
    return `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`;
}

function buildLinePath(values: readonly (number | null)[], x: (i: number) => number, y: (v: number) => number): string {
    let path = "";
    let open = false;
    values.forEach((v, i) => {
        if (v === null) {
            open = false;
        } else {
            path += `${open ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
            open = true;
        }
    });
    return path;
}

function renderSparkline(values: (number | null)[]): string {
    const W = 136;
    const H = 34;
    const px = 6;
    const py = 5;
    const n = values.length;
    const x = (i: number) => px + (i * (W - 2 * px)) / (n - 1);
    const y = (v: number) => py + (H - 2 * py) * (1 - v / 20);
    const d = buildLinePath(values, x, y);

    const lastIdx = values.reduce<number>((acc, v, i) => (v !== null ? i : acc), -1);
    const dots = values.map((v, i) => {
        if (v === null) {
            return "";
        }
        const tone = DOMElementBuilder.GetColor(v);
        const r = i === lastIdx ? 3.5 : 2.5;
        return `<circle class="oge-spark-dot ${tone}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${r}"><title>S${i + 1} : ${fmt(v)}</title></circle>`;
    }).join("");

    return `
        <svg class="oge-spark" viewBox="0 0 ${W} ${H}" aria-hidden="true">
            <line class="oge-spark-ten" x1="${px}" x2="${W - px}" y1="${y(10).toFixed(1)}" y2="${y(10).toFixed(1)}"/>
            ${d ? `<path class="oge-spark-line" d="${d}"/>` : ""}
            ${dots}
        </svg>
    `;
}

function renderJourneyChart(you: (number | null)[], promo: (number | null)[], selectedSem: number | null): string {
    const W = 680;
    const H = 200;
    const L = 30;
    const R = 16;
    const T = 24;
    const B = 28;
    const n = 6;
    const x = (i: number) => L + (i * (W - L - R)) / (n - 1);
    const y = (v: number) => T + (H - T - B) * (1 - v / 20);

    let grid = "";
    [0, 5, 10, 15, 20].forEach(v => {
        grid += `<line class="oge-jc-grid ${v === 10 ? "is-ten" : ""}" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/>`;
        grid += `<text class="oge-jc-ylab" x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}</text>`;
    });

    for (let i = 0; i < n; i++) {
        const isSel = selectedSem === i + 1;
        grid += `<text class="oge-jc-xlab ${isSel ? "is-sel" : ""}" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">S${i + 1}</text>`;
    }

    const wrapPath = (vals: readonly (number | null)[], cls: string): string => {
        const d = buildLinePath(vals, x, y);
        return d ? `<path class="${cls}" d="${d}"/>` : "";
    };

    const pts = you
        .map((v, i) => (v === null ? null : [x(i), y(v)] as [number, number]))
        .filter((p): p is [number, number] => p !== null);

    const area = pts.length > 1
        ? `<path class="oge-jc-area" d="M${pts[0][0].toFixed(1)} ${y(0).toFixed(1)} ${pts.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} L${pts[pts.length - 1][0].toFixed(1)} ${y(0).toFixed(1)} Z"/>`
        : "";

    const promoDots = promo.map((v, i) => (
        v === null
            ? ""
            : `<circle class="oge-jc-pdot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"><title>S${i + 1} · Promo : ${fmt(v)}</title></circle>`
    )).join("");

    const youDots = you.map((v, i) => {
        if (v === null) {
            return "";
        }
        const tone = DOMElementBuilder.GetColor(v);
        const anchor = i === 0 ? "start" : "middle";
        const tx = i === 0 ? x(i) + 6 : x(i);
        return `
            <circle class="oge-jc-dot ${tone}" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.8"><title>S${i + 1} : ${fmt(v)}</title></circle>
            <text class="oge-jc-val" x="${tx.toFixed(1)}" y="${(y(v) - 11).toFixed(1)}" text-anchor="${anchor}">${fmt(v)}</text>
        `;
    }).join("");

    return `
        <svg class="oge-jchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Évolution de la moyenne par semestre">
            <defs>
                <linearGradient id="ogeJcFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" style="stop-color:var(--oge-accent-blue);stop-opacity:0.24"/>
                    <stop offset="100%" style="stop-color:var(--oge-accent-blue);stop-opacity:0"/>
                </linearGradient>
            </defs>
            ${grid}
            ${area}
            ${wrapPath(promo, "oge-jc-promo")}
            ${wrapPath(you, "oge-jc-line")}
            ${promoDots}
            ${youDots}
        </svg>
    `;
}

/**
 * Génère le fragment HTML complet de la fenêtre Parcours & comparaisons BUT.
 *
 * @param journey Données agrégées sur les 6 semestres et 3 années de BUT.
 * @param tabs Onglets détectés dans OGE.
 * @param activeTabIndex Index de l'onglet actif.
 * @param isSyncing Indique si une synchronisation asynchrone est en cours.
 * @param hasMissingTabs Indique si des semestres restent à récupérer.
 * @param timelineHtmlFragment Fragment HTML optionnel affichant la timeline d'évolution.
 */
export function renderJourneySection(
    journey: JourneyData,
    tabs: StoredTabInfo[],
    activeTabIndex: number,
    isSyncing: boolean,
    hasMissingTabs: boolean,
    timelineHtmlFragment?: string
): string {
    const activeTab = tabs[activeTabIndex];
    const selectedSem = activeTab?.semester ?? null;
    const cachedCount = journey.slots.filter(s => s.sem !== null).length;
    const hasPromo = journey.promo.some(p => p !== null);

    const timelineHtml = journey.slots.map(sl => {
        const avg = sl.sem?.average ?? null;
        const tone = sl.sem ? DOMElementBuilder.GetColor(avg) : "Black";
        const valText = sl.sem ? fmt(avg) : (sl.state === "missing" ? "…" : "");
        const subText = LIBELLES_ETAT_NOEUD[sl.state];
        const isSelected = selectedSem === sl.n;
        const attrs = sl.tab
            ? `data-action="switch-semester" data-tab-index="${sl.tab.index}"`
            : "disabled";
        const nodeLabel = `Semestre ${sl.n} : ${valText || "à venir"} (${subText})`;

        return `
            <button type="button" class="oge-tl-node is-${sl.state} ${isSelected ? "is-sel" : ""} ${tone}" ${attrs} aria-label="${escapeHtml(nodeLabel)}">
                <span class="oge-tl-dot"></span>
                <span class="oge-tl-s">S${sl.n}</span>
                <span class="oge-tl-v">${valText}</span>
                <span class="oge-tl-sub">${subText}</span>
            </button>
        `;
    }).join("");

    const chartHtml = cachedCount > 0 ? `
        <div class="oge-journey-panel">
            <div class="oge-journey-panel-head">
                <h3>Évolution par semestre</h3>
                <div class="oge-journey-legend">
                    <span><i class="is-you"></i>Vous</span>
                    ${hasPromo ? '<span><i class="is-promo"></i>Promo</span>' : ""}
                </div>
            </div>
            ${renderJourneyChart(journey.overall, journey.promo, selectedSem)}
        </div>
    ` : "";

    const radarSlot = (selectedSem !== null
        ? journey.slots.find(sl => sl.n === selectedSem && sl.sem && sl.sem.ues.length > 0)
        : undefined)
        ?? [...journey.slots].reverse().find(sl => sl.sem && sl.sem.ues.length > 0);

    let radarHtml = "";
    if (radarSlot?.sem) {
        const yearNum = Math.ceil(radarSlot.n / 2);
        const yearRows = journey.years.find(y => y.year === yearNum)?.rows ?? [];
        const blockedByComp = new Map(yearRows.map(r => [r.comp, r.blocked]));
        const pointsRadar: PointCompetenceRadar[] = radarSlot.sem.ues.map(u => ({
            numero: u.comp,
            libelle: u.short || `C${u.comp}`,
            moyenne: u.value,
            estBloquee: blockedByComp.get(u.comp) ?? false
        }));
        const radarBody = rendreContenuRadarCompetences(pointsRadar);
        if (radarBody) {
            radarHtml = `
                <div class="oge-journey-panel">
                    <div class="oge-journey-panel-head">
                        <h3>Profil de compétences <span>S${radarSlot.n}</span></h3>
                        <span class="oge-radar-subtitle">Repères 10/20 et 8/20</span>
                    </div>
                    <div class="oge-radar-content">
                        ${radarBody}
                    </div>
                </div>
            `;
        }
    }

    const compsHtml = journey.comps.length > 0 ? `
        <div class="oge-journey-panel">
            <div class="oge-journey-panel-head">
                <h3>Compétences</h3>
            </div>
            <div class="oge-comp-list">
                ${journey.comps.map(c => {
                    const lastIdx = c.values.reduce<number>((acc, v, i) => (v !== null ? i : acc), -1);
                    const prevIdx = c.values.reduce<number>((acc, v, i) => (i < lastIdx && v !== null ? i : acc), -1);
                    const lastVal = lastIdx >= 0 ? c.values[lastIdx] : null;
                    const prevVal = prevIdx >= 0 ? c.values[prevIdx] : null;
                    const delta = lastVal !== null && prevVal !== null ? lastVal - prevVal : null;
                    const tone = DOMElementBuilder.GetColor(lastVal);
                    return `
                        <div class="oge-comp-row" data-comp="${c.comp}">
                            <span class="oge-comp-name"><b data-comp="${c.comp}">C${c.comp}</b>${escapeHtml(c.short)}</span>
                            ${renderSparkline(c.values)}
                            <span class="oge-comp-last">
                                <span class="oge-comp-val ${tone}">${fmt(lastVal)}</span>
                                <small>${lastIdx >= 0 ? `S${lastIdx + 1}` : ""}${delta !== null ? ` · <span class="${delta >= 0 ? "is-pos" : "is-neg"}">${fmtSigned(delta)}</span>` : ""}</small>
                            </span>
                        </div>
                    `;
                }).join("")}
            </div>
        </div>
    ` : "";

    const yearsHtml = journey.years.filter(y => y.rows.length > 0).map(y => {
        const a = y.odd;
        const b = y.even;
        const yearLabel = a.sem?.year || b.sem?.year || "";
        const oddOnly = !y.verdict && Boolean(a.sem) && y.rows.every(r => r.b === null);

        let verdictHtml = "";
        if (y.verdict) {
            const v = y.verdict;
            const hasBlocked = v.aBlocage;
            const nextLabel = y.year < 3 ? `Passage en BUT ${y.year + 1}` : "Diplôme";
            const good = y.year < 3 ? v.passage : v.year;
            const vClass = v.year ? "is-ok" : (hasBlocked ? "is-blocked" : (good ? "is-warn" : "is-bad"));
            const title = v.year
                ? "Année validée"
                : (hasBlocked
                    ? `${nextLabel} : Bloqué`
                    : (good ? `${nextLabel} : conditions remplies` : `${nextLabel} : conditions non remplies`));
            const firstReason = y.rows.find(r => r.raisonBlocage)?.raisonBlocage;
            const vTooltip = firstReason
                ?? (y.year >= 3
                    ? INFO_VALIDATION_STRICTE_BUT3
                    : (y.year === 2
                        ? "En BUT 2, le passage requiert plus de la moitié des compétences ≥ 10, aucune sous 8, aucune compétence déjà à 8–10 en BUT 1 et les compétences terminales (C1, C2, C6) ≥ 10."
                        : "En BUT 1, le passage requiert plus de la moitié des compétences ≥ 10 et aucune sous 8."));
            verdictHtml = `
                <div class="oge-year-verdict ${vClass}" title="${escapeHtml(vTooltip)}">
                    <strong>${escapeHtml(title)}</strong>
                    <span>${v.ok}/${v.total} compétences ≥ 10${v.allAbove8 ? ", aucune sous 8" : ", au moins une sous 8"}</span>
                </div>
            `;
        }

        const headRow = oddOnly
            ? `<div class="oge-yr-row is-head is-two"><span>Compétence</span><span>S${a.n}</span><span title="Moyenne nécessaire au semestre suivant pour obtenir 10/20 sur l'année">Objectif S${b.n}</span></div>`
            : `<div class="oge-yr-row is-head"><span>Compétence</span><span>S${a.n}</span><span>S${b.n}</span><span title="Moyenne annuelle (S${a.n} + S${b.n}) / 2">Année</span></div>`;

        const bodyRows = y.rows.map(r => {
            const isBlockingBut2 = y.year === 2 && COMPETENCES_TERMINALES_BUT2.has(r.comp);
            const tipText = r.raisonBlocage ?? (isBlockingBut2 ? INFO_COMPETENCE_TERMINALE_BUT2 : (y.year >= 3 && r.rcue !== null && r.rcue < 10 ? INFO_VALIDATION_STRICTE_BUT3 : ""));
            const rowTip = tipText ? ` title="${escapeHtml(tipText)}"` : "";
            const rcueTone = r.blocked ? "Violet" : (r.status === "ok" ? "Green" : (r.status === "warn" ? "Orange" : (r.status === "bad" ? "Red" : "Black")));

            return oddOnly
                ? `
                    <div class="oge-yr-row is-two" data-comp="${r.comp}"${rowTip}>
                        <span class="oge-yr-name"><b data-comp="${r.comp}">C${r.comp}</b>${escapeHtml(r.short)}</span>
                        <span class="oge-yr-num ${DOMElementBuilder.GetColor(r.a)}">${fmt(r.a)}</span>
                        <span class="oge-yr-num is-target" title="${r.floor !== null ? `Plancher 8 : ${fmt(r.floor)} minimum pour éviter une note éliminatoire` : ""}">${r.target !== null && r.target <= 0 ? "Acquis" : fmt(r.target)}</span>
                    </div>
                `
                : `
                    <div class="oge-yr-row" data-comp="${r.comp}"${rowTip}>
                        <span class="oge-yr-name"><b data-comp="${r.comp}">C${r.comp}</b>${escapeHtml(r.short)}</span>
                        <span class="oge-yr-num ${DOMElementBuilder.GetColor(r.a)}">${fmt(r.a)}</span>
                        <span class="oge-yr-num ${DOMElementBuilder.GetColor(r.b)}">${fmt(r.b)}</span>
                        <span class="oge-yr-num ${rcueTone}">${fmt(r.rcue)}</span>
                    </div>
                `;
        }).join("");

        return `
            <div class="oge-journey-panel">
                <div class="oge-journey-panel-head">
                    <h3>BUT ${y.year}${yearLabel ? ` <span>${escapeHtml(yearLabel)}</span>` : ""}</h3>
                </div>
                ${verdictHtml}
                <div class="oge-yr-table">
                    ${headRow}
                    ${bodyRows}
                </div>
            </div>
        `;
    }).join("");

    return `
        <section class="oge-journey-section" aria-label="Parcours et comparaisons">
            <div class="oge-journey-head">
                <h2 class="oge-journey-title">Parcours &amp; comparaisons</h2>
                ${hasMissingTabs && !isSyncing ? `
                    <button type="button" class="oge-journey-sync-btn" data-action="sync-missing">
                        Synchroniser les semestres
                    </button>
                ` : ""}
            </div>
            <div class="oge-timeline" role="group" aria-label="Frise des semestres S1 à S6">${timelineHtml}</div>
            ${radarHtml}
            ${timelineHtmlFragment ?? ""}
            ${chartHtml}
            ${compsHtml}
            ${yearsHtml}
        </section>
    `;
}
