/**
 * Générateur du schéma récapitulatif polygonal / hexagonal (radar) des compétences
 * par rapport au seuil de validation de 10/20 et au plancher de 8/20 (principe S).
 * Ne réalise ni calcul métier de moyenne ni accès DOM ; échappe tout libellé dynamique.
 *
 * Réutilise `DOMElementBuilder.GetColor` issu de la rétro-ingénierie d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {DOMElementBuilder} from "../../../core/view/DOMElementBuilder";
import {escapeHtml} from "../DomUtils";

/** Point d'entrée d'une compétence sur le schéma radar */
export interface PointCompetenceRadar {
    numero: number;
    libelle: string;
    moyenne: number | null;
    estBloquee?: boolean;
}

/** Coordonnées SVG calculées d'un sommet polygonal */
export interface CoordonneesPointRadar {
    x: number;
    y: number;
}

/**
 * Calcule la position `(x, y)` d'une valeur sur 20 pour le sommet `index` d'un polygone à `total` côtés,
 * en partant du sommet supérieur (`-90°`) dans le sens horaire.
 */
export function calculerPointPolygone(
    cx: number,
    cy: number,
    rayonMax: number,
    valeurSur20: number,
    index: number,
    total: number
): CoordonneesPointRadar {
    const nb = Math.max(1, total);
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / nb;
    const clamped = Number.isFinite(valeurSur20) ? Math.max(0, Math.min(20, valeurSur20)) : 0;
    const rayon = (clamped / 20) * rayonMax;
    return {
        x: Math.round((cx + Math.cos(angle) * rayon) * 100) / 100,
        y: Math.round((cy + Math.sin(angle) * rayon) * 100) / 100
    };
}

function construirePolygoneNiveau(
    cx: number,
    cy: number,
    rayonMax: number,
    valeur: number,
    total: number
): string {
    return Array.from({length: total}, (_, i) => {
        const pt = calculerPointPolygone(cx, cy, rayonMax, valeur, i, total);
        return `${pt.x},${pt.y}`;
    }).join(" ");
}

function rendreRepliBarres(points: readonly PointCompetenceRadar[]): string {
    return `
        <div class="oge-radar-bars" role="img" aria-label="Comparaison des compétences par rapport au seuil de 10 sur 20">
            ${points.map(p => {
                const tone = p.estBloquee ? "Violet" : DOMElementBuilder.GetColor(p.moyenne);
                const val = p.moyenne !== null ? Math.max(0, Math.min(20, p.moyenne)) : 0;
                const pct = ((val / 20) * 100).toFixed(1);
                const valText = p.moyenne !== null ? p.moyenne.toFixed(2) : "N/A";
                return `
                    <div class="oge-radar-bar-row">
                        <span class="oge-radar-bar-label">${escapeHtml(`C${p.numero} ${p.libelle}`)}</span>
                        <div class="oge-radar-bar-track">
                            <span class="oge-radar-bar-marker is-floor" style="left: 40%" title="Plancher 8/20"></span>
                            <span class="oge-radar-bar-marker is-pass" style="left: 50%" title="Seuil 10/20"></span>
                            <div class="oge-radar-bar-fill ${tone}" style="width: ${pct}%"></div>
                        </div>
                        <span class="oge-radar-bar-val ${tone}">${valText}</span>
                    </div>
                `;
            }).join("")}
        </div>
    `;
}

/**
 * Génère uniquement le contenu interne du schéma radar (SVG polygonal ou barres + légende),
 * réutilisable dans la vue Statistiques / Parcours sans dupliquer le rendu.
 */
export function rendreContenuRadarCompetences(points: readonly PointCompetenceRadar[]): string {
    if (points.length === 0) {
        return "";
    }

    const total = points.length;
    const cx = 190;
    const cy = 160;
    const rayonMax = 92;
    const rayonLabels = 122;

    const grid20 = construirePolygoneNiveau(cx, cy, rayonMax, 20, total);
    const grid15 = construirePolygoneNiveau(cx, cy, rayonMax, 15, total);
    const seuil10 = construirePolygoneNiveau(cx, cy, rayonMax, 10, total);
    const plancher8 = construirePolygoneNiveau(cx, cy, rayonMax, 8, total);

    const studentPoints = points.map((p, i) => {
        const val = p.moyenne !== null ? p.moyenne : 0;
        return calculerPointPolygone(cx, cy, rayonMax, val, i, total);
    });
    const studentPolygon = studentPoints.map(pt => `${pt.x},${pt.y}`).join(" ");

    const axesSvg = points.map((_, i) => {
        const edge = calculerPointPolygone(cx, cy, rayonMax, 20, i, total);
        return `<line class="oge-radar-axis" x1="${cx}" y1="${cy}" x2="${edge.x}" y2="${edge.y}"/>`;
    }).join("");

    const dotsAndLabelsSvg = points.map((p, i) => {
        const pt = studentPoints[i];
        const labelPos = calculerPointPolygone(cx, cy, rayonLabels, 20, i, total);
        const tone = p.estBloquee ? "Violet" : DOMElementBuilder.GetColor(p.moyenne);
        const valText = p.moyenne !== null ? p.moyenne.toFixed(2) : "N/A";
        const titreInfobulle = `C${p.numero} ${p.libelle} : ${p.moyenne !== null ? `${valText}/20` : "N/A"}${p.estBloquee ? " (Bloqué)" : ""}`;
        const dx = labelPos.x - cx;
        const anchor = Math.abs(dx) < 12 ? "middle" : (dx > 0 ? "start" : "end");
        const dyOffset = labelPos.y < cy - 30 ? -3 : (labelPos.y > cy + 30 ? 8 : 2);

        return `
            <circle class="oge-radar-point ${tone}" cx="${pt.x}" cy="${pt.y}" r="4.8">
                <title>${escapeHtml(titreInfobulle)}</title>
            </circle>
            <g class="oge-radar-label-group" transform="translate(${labelPos.x}, ${labelPos.y + dyOffset})">
                <text class="oge-radar-label-name" text-anchor="${anchor}" y="0">${escapeHtml(`C${p.numero} · ${p.libelle}`)}</text>
                <text class="oge-radar-label-val ${tone}" text-anchor="${anchor}" y="13">${escapeHtml(valText)}</text>
            </g>
        `;
    }).join("");

    const bodyHtml = total >= 3
        ? `
            <div class="oge-radar-svg-wrap">
                <svg class="oge-radar-svg" viewBox="0 0 380 320" role="img" aria-label="Schéma radar des compétences par rapport au seuil de 10 sur 20">
                    <polygon class="oge-radar-grid" points="${grid20}"/>
                    <polygon class="oge-radar-grid" points="${grid15}"/>
                    <polygon class="oge-radar-threshold-10" points="${seuil10}"/>
                    <polygon class="oge-radar-threshold-8" points="${plancher8}"/>
                    ${axesSvg}
                    <polygon class="oge-radar-area" points="${studentPolygon}"/>
                    <text class="oge-radar-scale-tag" x="${cx + 4}" y="${(cy - (rayonMax * 10) / 20 - 3).toFixed(1)}">10</text>
                    <text class="oge-radar-scale-tag is-floor" x="${cx + 4}" y="${(cy - (rayonMax * 8) / 20 + 9).toFixed(1)}">8</text>
                    ${dotsAndLabelsSvg}
                </svg>
            </div>
        `
        : rendreRepliBarres(points);

    const legendHtml = `
        <div class="oge-radar-legend">
            <span class="oge-radar-leg-item"><i class="is-pass" aria-hidden="true"></i>Seuil 10/20</span>
            <span class="oge-radar-leg-item"><i class="is-floor" aria-hidden="true"></i>Plancher 8/20</span>
            <span class="oge-radar-leg-item"><i class="is-valid" aria-hidden="true"></i>Validée (≥ 10)</span>
            <span class="oge-radar-leg-item"><i class="is-blocked" aria-hidden="true"></i>Bloquée</span>
        </div>
    `;

    return `${bodyHtml}${legendHtml}`;
}

/**
 * Génère le panneau repliable contenant le schéma hexagonal/radar des compétences
 * et la légende de lecture par rapport aux seuils de 10/20 et 8/20.
 */
export function rendreSchemaRadarCompetences(
    points: readonly PointCompetenceRadar[],
    ouvert: boolean
): string {
    if (points.length === 0) {
        return "";
    }

    return `
        <section class="oge-radar-panel ${ouvert ? "is-open" : ""}" aria-label="Schéma récapitulatif des compétences">
            <button type="button" id="oge-toggle-radar" class="oge-radar-toggle" aria-expanded="${ouvert}" aria-controls="oge-radar-content">
                <span class="oge-radar-toggle-left">
                    <span class="oge-radar-title">Profil de compétences</span>
                    <span class="oge-radar-subtitle">Repères 10/20 et 8/20</span>
                </span>
                <span class="oge-radar-chevron" aria-hidden="true">${ouvert ? "▾" : "▸"}</span>
            </button>
            ${ouvert ? `
                <div class="oge-radar-content" id="oge-radar-content">
                    ${rendreContenuRadarCompetences(points)}
                </div>
            ` : ""}
        </section>
    `;
}
