import {escapeHtml} from "../DomUtils";
import {PointTimelineEvolution, StatutEvolution} from "../services/HistoriqueMoyennes";

/** Options d'affichage du panneau de timeline d'évolution */
export interface OptionsRenduTimeline {
    readonly ouvert?: boolean;
    readonly titre?: string;
    readonly compact?: boolean;
    readonly repliable?: boolean;
}

const LIBELLES_STATUT: Record<StatutEvolution, string> = {
    valide: "Valide",
    passe: "Passe",
    invalide: "Invalide",
    bloque: "Bloqué"
};

/**
 * Génère le panneau SVG + liste chronologique retraçant l'évolution de la moyenne
 * du semestre et l'évolution du statut BUT (Valide, Passe, Invalide, Bloqué).
 */
export function rendreTimelineEvolution(
    points: readonly PointTimelineEvolution[],
    options: OptionsRenduTimeline = {}
): string {
    const {
        ouvert = true,
        titre = "Évolution de la moyenne",
        compact = false,
        repliable = true
    } = options;

    const dernierPoint = points.length > 0 ? points[points.length - 1] : null;
    const premierPoint = points.length > 0 ? points[0] : null;
    const delta = premierPoint && dernierPoint && points.length >= 2
        ? dernierPoint.moyenne - premierPoint.moyenne
        : null;
    const deltaHtml = delta !== null
        ? `<span class="oge-evo-delta ${delta >= 0 ? "is-up" : "is-down"}" title="Variation entre le premier et le dernier relevé">${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(2)}</span>`
        : "";
    const resumeHeader = dernierPoint
        ? `${dernierPoint.moyenne.toFixed(2)} / 20 · ${LIBELLES_STATUT[dernierPoint.statut]}`
        : `${points.length} relevé`;

    const corpsHtml = points.length === 0
        ? `<div class="oge-evo-empty">L'historique se construira automatiquement au fil des notes publiées et de vos visites sur le détail des matières.</div>`
        : rendreContenuTimeline(points);

    if (!repliable) {
        return `
            <section class="oge-evo-panel${compact ? " is-compact" : ""}" aria-label="${escapeHtml(titre)}">
                <div class="oge-evo-head-static">
                    <div class="oge-evo-head-left">
                        <span class="oge-evo-title">${escapeHtml(titre)}</span>
                        <span class="oge-evo-subtitle">${escapeHtml(resumeHeader)}</span>
                    </div>
                    ${deltaHtml}
                </div>
                <div class="oge-evo-body">
                    ${corpsHtml}
                </div>
            </section>
        `;
    }

    return `
        <section class="oge-evo-panel${compact ? " is-compact" : ""}${ouvert ? "" : " is-collapsed"}" aria-label="${escapeHtml(titre)}">
            <button type="button" id="oge-toggle-timeline" class="oge-evo-toggle" aria-expanded="${ouvert}" aria-controls="oge-timeline-body">
                <span class="oge-evo-head-left">
                    <span class="oge-evo-title">${escapeHtml(titre)}</span>
                    <span class="oge-evo-subtitle">${escapeHtml(resumeHeader)}</span>
                </span>
                <span class="oge-evo-head-right">
                    ${deltaHtml}
                    <span class="oge-evo-chevron" aria-hidden="true">${ouvert ? "▾" : "▸"}</span>
                </span>
            </button>
            ${ouvert ? `<div id="oge-timeline-body" class="oge-evo-body">${corpsHtml}</div>` : ""}
        </section>
    `;
}

function rendreContenuTimeline(points: readonly PointTimelineEvolution[]): string {
    const W = 680;
    const H = 220;
    const L = 38;
    const R = 18;
    const T = 18;
    const B = 34;
    const plotW = W - L - R;
    const plotH = H - T - B;

    const x = (i: number): number => (
        points.length === 1 ? L + plotW / 2 : L + (i * plotW) / (points.length - 1)
    );
    const y = (v: number): number => {
        const clamped = Math.min(20, Math.max(0, v));
        return T + plotH * (1 - clamped / 20);
    };

    const bandsHtml = `
        <rect class="oge-evo-band is-valide" x="${L}" y="${y(20).toFixed(1)}" width="${plotW}" height="${(y(10) - y(20)).toFixed(1)}"/>
        <rect class="oge-evo-band is-passe" x="${L}" y="${y(10).toFixed(1)}" width="${plotW}" height="${(y(8) - y(10)).toFixed(1)}"/>
        <rect class="oge-evo-band is-invalide" x="${L}" y="${y(8).toFixed(1)}" width="${plotW}" height="${(y(0) - y(8)).toFixed(1)}"/>
    `;

    const gridLines = [0, 5, 8, 10, 15, 20].map((v) => {
        const yy = y(v).toFixed(1);
        const cls = v === 10
            ? "oge-evo-threshold is-ten"
            : (v === 8 ? "oge-evo-threshold is-eight" : "oge-evo-grid");
        return `
            <line class="${cls}" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/>
            <text class="oge-evo-ylab" x="${L - 7}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${v}</text>
        `;
    }).join("");

    const labelStep = points.length <= 7 ? 1 : Math.ceil(points.length / 7);
    const xLabels = points.map((p, i) => {
        const estVisible = i === 0 || i === points.length - 1 || i % labelStep === 0;
        if (!estVisible) return "";
        const anchor = i === 0 && points.length > 1
            ? "start"
            : (i === points.length - 1 && points.length > 1 ? "end" : "middle");
        return `<text class="oge-evo-xlab" x="${x(i).toFixed(1)}" y="${H - 10}" text-anchor="${anchor}">${escapeHtml(p.dateLabel)}</text>`;
    }).join("");

    const linePath = points.length >= 2
        ? points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.moyenne).toFixed(1)}`).join(" ")
        : "";

    const pointsHtml = points.map((p, i) => {
        const cx = x(i).toFixed(1);
        const cy = y(p.moyenne).toFixed(1);
        const statutLabel = LIBELLES_STATUT[p.statut];
        const tooltip = escapeHtml(`${p.dateLabel} · ${p.libelle} : ${p.moyenne.toFixed(2)}/20 (${statutLabel})`);
        const halo = p.statut === "bloque"
            ? `<circle class="oge-evo-point-halo" cx="${cx}" cy="${cy}" r="8.5" aria-hidden="true"/>`
            : "";
        return `
            ${halo}
            <circle class="oge-evo-point is-${p.statut}" cx="${cx}" cy="${cy}" r="4.8"><title>${tooltip}</title></circle>
        `;
    }).join("");

    const milestones = [...points].reverse().slice(0, 8);

    return `
        <svg class="oge-evo-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Graphique d'évolution chronologique de la moyenne">
            ${bandsHtml}
            ${gridLines}
            ${xLabels}
            ${linePath ? `<path class="oge-evo-line" d="${linePath}"/>` : ""}
            ${pointsHtml}
        </svg>
        <div class="oge-evo-legend" aria-label="Légende des statuts">
            <span class="oge-evo-leg-item"><i class="is-valide" aria-hidden="true"></i>Valide (≥ 10)</span>
            <span class="oge-evo-leg-item"><i class="is-passe" aria-hidden="true"></i>Passe (8–10)</span>
            <span class="oge-evo-leg-item"><i class="is-invalide" aria-hidden="true"></i>Invalide (&lt; 8)</span>
            <span class="oge-evo-leg-item"><i class="is-bloque" aria-hidden="true"></i>Bloqué</span>
        </div>
        ${points.length === 1 ? `
            <p class="oge-evo-single-hint">Un premier relevé est enregistré ; la courbe se tracera automatiquement dès la prochaine note ou évolution.</p>
        ` : ""}
        <div class="oge-evo-milestones" aria-label="Jalons chronologiques récents">
            ${milestones.map((m) => `
                <div class="oge-evo-milestone">
                    <span class="oge-evo-ms-date">${escapeHtml(m.dateLabel)}</span>
                    <span class="oge-evo-ms-label" title="${escapeHtml(m.libelle)}">${escapeHtml(m.libelle)}</span>
                    <span class="oge-evo-ms-avg">${m.moyenne.toFixed(2)}</span>
                    <span class="oge-evo-ms-status is-${m.statut}">${escapeHtml(LIBELLES_STATUT[m.statut])}</span>
                </div>
            `).join("")}
        </div>
    `;
}
