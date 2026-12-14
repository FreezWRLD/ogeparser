import {escapeHtml} from "./DomUtils";
import {BLOCKING_COMPETENCIES, BLOCKING_TOOLTIP, JourneyData, StoredTabInfo} from "./SemesterStore";

function fmt(v: number | null): string {
    return v == null || isNaN(v) ? "–" : v.toFixed(2);
}

function fmtSigned(d: number): string {
    return `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(2)}`;
}

function toneClass(v: number | null): string {
    if (v == null || isNaN(v)) return "Black";
    if (v >= 10) return "Green";
    if (v >= 8) return "Orange";
    return "Red";
}

function renderSparkline(values: (number | null)[]): string {
    const W = 136;
    const H = 34;
    const px = 6;
    const py = 5;
    const n = values.length;
    const x = (i: number) => px + (i * (W - 2 * px)) / (n - 1);
    const y = (v: number) => py + (H - 2 * py) * (1 - v / 20);

    let d = "";
    let open = false;
    values.forEach((v, i) => {
        if (v == null) {
            open = false;
            return;
        }
        d += `${open ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
        open = true;
    });

    const lastIdx = values.reduce<number>((acc, v, i) => (v != null ? i : acc), -1);
    const dots = values.map((v, i) => {
        if (v == null) return "";
        const tone = toneClass(v);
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

    const buildPath = (vals: (number | null)[], cls: string) => {
        let d = "";
        let open = false;
        vals.forEach((v, i) => {
            if (v == null) {
                open = false;
                return;
            }
            d += `${open ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)} `;
            open = true;
        });
        return d ? `<path class="${cls}" d="${d}"/>` : "";
    };

    const pts = you
        .map((v, i) => (v == null ? null : [x(i), y(v)] as [number, number]))
        .filter((p): p is [number, number] => p !== null);

    let area = "";
    if (pts.length > 1) {
        area = `<path class="oge-jc-area" d="M${pts[0][0].toFixed(1)} ${y(0).toFixed(1)} ${pts.map(p => `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} L${pts[pts.length - 1][0].toFixed(1)} ${y(0).toFixed(1)} Z"/>`;
    }

    const promoDots = promo.map((v, i) => {
        if (v == null) return "";
        return `<circle class="oge-jc-pdot" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"><title>S${i + 1} · Promo : ${fmt(v)}</title></circle>`;
    }).join("");

    const youDots = you.map((v, i) => {
        if (v == null) return "";
        const tone = toneClass(v);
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
            ${buildPath(promo, "oge-jc-promo")}
            ${buildPath(you, "oge-jc-line")}
            ${promoDots}
            ${youDots}
        </svg>
    `;
}

export function renderJourneySection(
    journey: JourneyData,
    tabs: StoredTabInfo[],
    activeTabIndex: number,
    isSyncing: boolean,
    hasMissingTabs: boolean
): string {
    const activeTab = tabs[activeTabIndex];
    const selectedSem = activeTab?.semester ?? null;
    const cachedCount = journey.slots.filter(s => s.sem !== null).length;
    const hasPromo = journey.promo.some(p => p != null);

    const timelineHtml = journey.slots.map(sl => {
        const avg = sl.sem?.average ?? null;
        const tone = sl.sem ? toneClass(avg) : "Black";
        const valText = sl.sem ? fmt(avg) : (sl.state === "missing" ? "…" : "");
        const subText = sl.state === "final"
            ? "Terminé"
            : (sl.state === "ongoing" ? "En cours" : (sl.state === "missing" ? "À synchro" : "À venir"));
        const isSelected = selectedSem === sl.n;
        const attrs = sl.tab
            ? `data-action="switch-semester" data-tab-index="${sl.tab.index}"`
            : "disabled";

        return `
            <button type="button" class="oge-tl-node is-${sl.state} ${isSelected ? "is-sel" : ""} ${tone}" ${attrs}>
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

    const compsHtml = journey.comps.length > 0 ? `
        <div class="oge-journey-panel">
            <div class="oge-journey-panel-head">
                <h3>Compétences</h3>
            </div>
            <div class="oge-comp-list">
                ${journey.comps.map(c => {
                    const lastIdx = c.values.reduce<number>((acc, v, i) => (v != null ? i : acc), -1);
                    const prevIdx = c.values.reduce<number>((acc, v, i) => (i < lastIdx && v != null ? i : acc), -1);
                    const lastVal = lastIdx >= 0 ? c.values[lastIdx] : null;
                    const prevVal = prevIdx >= 0 ? c.values[prevIdx] : null;
                    const delta = lastVal != null && prevVal != null ? lastVal - prevVal : null;
                    const tone = toneClass(lastVal);
                    return `
                        <div class="oge-comp-row" data-comp="${c.comp}">
                            <span class="oge-comp-name"><b data-comp="${c.comp}">C${c.comp}</b>${escapeHtml(c.short)}</span>
                            ${renderSparkline(c.values)}
                            <span class="oge-comp-last">
                                <span class="oge-comp-val ${tone}">${fmt(lastVal)}</span>
                                <small>${lastIdx >= 0 ? `S${lastIdx + 1}` : ""}${delta != null ? ` · <span class="${delta >= 0 ? "is-pos" : "is-neg"}">${fmtSigned(delta)}</span>` : ""}</small>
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
        const oddOnly = !y.verdict && Boolean(a.sem) && y.rows.every(r => r.b == null);

        let verdictHtml = "";
        if (y.verdict) {
            const v = y.verdict;
            const hasBlocked = y.year === 2 && y.rows.some(r => r.blocked);
            const nextLabel = y.year < 3 ? `Passage en BUT ${y.year + 1}` : "Diplôme";
            const good = y.year < 3 ? v.passage : v.year;
            const vClass = v.year ? "is-ok" : (hasBlocked ? "is-blocked" : (good ? "is-warn" : "is-bad"));
            const title = v.year
                ? "Année validée"
                : (hasBlocked
                    ? `${nextLabel} : Bloqué (compétence bloquante < 10)`
                    : (good ? `${nextLabel} : conditions remplies` : `${nextLabel} : conditions non remplies`));
            const vTooltip = hasBlocked
                ? BLOCKING_TOOLTIP
                : "En BUT1/BUT2, le passage requiert plus de la moitié des compétences ≥ 10 et aucune sous 8 (en BUT2, C1, C2 et C6 doivent aussi être ≥ 10).";
            verdictHtml = `
                <div class="oge-year-verdict ${vClass}" title="${escapeHtml(vTooltip)}">
                    <strong>${title}</strong>
                    <span>${v.ok}/${v.total} compétences ≥ 10${v.allAbove8 ? ", aucune sous 8" : ", au moins une sous 8"}</span>
                </div>
            `;
        }

        const headRow = oddOnly
            ? `<div class="oge-yr-row is-head is-two"><span>Compétence</span><span>S${a.n}</span><span title="Moyenne nécessaire au semestre suivant pour obtenir 10/20 sur l'année">Objectif S${b.n}</span></div>`
            : `<div class="oge-yr-row is-head"><span>Compétence</span><span>S${a.n}</span><span>S${b.n}</span><span title="Moyenne annuelle (S${a.n} + S${b.n}) / 2">Année</span></div>`;

        const bodyRows = y.rows.map(r => {
            const isBlockingBut2 = y.year === 2 && BLOCKING_COMPETENCIES.has(r.comp);
            const rowTip = isBlockingBut2 ? ` title="${escapeHtml(BLOCKING_TOOLTIP)}"` : "";
            if (oddOnly) {
                return `
                    <div class="oge-yr-row is-two" data-comp="${r.comp}"${rowTip}>
                        <span class="oge-yr-name"><b data-comp="${r.comp}">C${r.comp}</b>${escapeHtml(r.short)}</span>
                        <span class="oge-yr-num ${toneClass(r.a)}">${fmt(r.a)}</span>
                        <span class="oge-yr-num is-target" title="${r.floor != null ? `Plancher 8 : ${fmt(r.floor)} minimum pour éviter une note éliminatoire` : ""}">${r.target != null && r.target <= 0 ? "Acquis" : fmt(r.target)}</span>
                    </div>
                `;
            }
            const rcueTone = r.blocked ? "Violet" : (r.status === "ok" ? "Green" : (r.status === "warn" ? "Orange" : (r.status === "bad" ? "Red" : "Black")));
            return `
                <div class="oge-yr-row" data-comp="${r.comp}"${rowTip}>
                    <span class="oge-yr-name"><b data-comp="${r.comp}">C${r.comp}</b>${escapeHtml(r.short)}</span>
                    <span class="oge-yr-num ${toneClass(r.a)}">${fmt(r.a)}</span>
                    <span class="oge-yr-num ${toneClass(r.b)}">${fmt(r.b)}</span>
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
            <div class="oge-timeline" role="list">${timelineHtml}</div>
            ${chartHtml}
            ${compsHtml}
            ${yearsHtml}
        </section>
    `;
}
