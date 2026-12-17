/**
 * Moteur de rendu HTML dédié aux statistiques officielles du jury sur les semestres passés
 * (`Vous`, `Promo`, `Min`, `Max`, `Rang`) — principe S.
 * Échappe systématiquement les libellés via `escapeHtml` (XSS-safe) et s'appuie sur
 * `IAnalyseurStatistiquesJury` (principe D).
 */
import {DOMElementBuilder} from "../../../core/view/DOMElementBuilder";
import {escapeHtml} from "../DomUtils";
import {
    AnalyseurStatistiquesJury,
    IAnalyseurStatistiquesJury,
    RangPromotion,
    StatsOfficiellesLigne,
    SyntheseJurySemestre,
    SyntheseJuryUE
} from "../services/StatistiquesJury";

/** Contrat de rendu des statistiques officielles post-jury (principe D). */
export interface IRenduStatsJury {
    rendreResumeHero(synthese: SyntheseJurySemestre): string;
    rendreStatsCarteUE(syntheseUE: SyntheseJuryUE): string;
    rendreBadgeRangCompact(rang: RangPromotion | null, contexte?: string): string;
    rendreStatsEntetePole(statsPole: StatsOfficiellesLigne | null): string;
    rendreStatsRessource(statsRes: StatsOfficiellesLigne | null): string;
}

function formatNote(valeur: number | null): string {
    return valeur !== null && Number.isFinite(valeur) ? valeur.toFixed(2) : "—";
}

function formatEcart(vous: number | null, promo: number | null): string {
    if (vous === null || promo === null || !Number.isFinite(vous) || !Number.isFinite(promo)) {
        return "";
    }
    const diff = Math.round((vous - promo) * 100) / 100;
    const signe = diff >= 0 ? "+" : "";
    const cls = diff >= 0 ? "is-pos" : "is-neg";
    const ecartAria = escapeHtml(`Écart avec la promotion : ${signe}${diff.toFixed(2)} points`);
    return `<span class="oge-jury-delta ${cls}" title="Écart par rapport à la moyenne de promotion" aria-label="${ecartAria}">${signe}${diff.toFixed(2)}</span>`;
}

/**
 * Produit les composants visuels HTML pour comparer l'étudiant à sa promotion sur les semestres clôturés.
 */
export class RenduStatsJury implements IRenduStatsJury {
    private readonly analyseur: IAnalyseurStatistiquesJury;

    /**
     * Crée le moteur de rendu des statistiques jury avec son analyseur métier injecté (DIP).
     *
     * @param analyseur Analyseur utilisé pour qualifier les rangs et calculer les positions sur l'échelle 0–20.
     */
    public constructor(analyseur: IAnalyseurStatistiquesJury = new AnalyseurStatistiquesJury()) {
        this.analyseur = analyseur;
    }

    /** Rend une puce colorée de classement `pos/effectif` avec info-bulle de quartile. */
    public rendreBadgeRangCompact(rang: RangPromotion | null, contexte?: string, prefixe?: string): string {
        if (!rang) {
            return "";
        }
        const tonalite = this.analyseur.calculerTonaliteRang(rang);
        const topPct = this.analyseur.calculerPercentileRang(rang);
        const suffixeTop = `${rang.position}e sur ${rang.effectif} (Top ${topPct} %)`;
        const tooltip = escapeHtml(contexte ? `${contexte} — ${suffixeTop}` : suffixeTop);
        const debut = prefixe ? escapeHtml(prefixe) : "";
        return `<span class="oge-jury-rank-badge is-${tonalite}" title="${tooltip}" aria-label="${tooltip}">${debut}${rang.position}/${rang.effectif}</span>`;
    }

    /** Rend la synthèse globale du jury dans la carte héro du semestre passé. */
    public rendreResumeHero(synthese: SyntheseJurySemestre): string {
        const youColor = DOMElementBuilder.GetColor(synthese.moyenneEtudiant);
        const ecartHtml = formatEcart(synthese.moyenneEtudiant, synthese.moyennePromo);

        let rangHtml = `<span class="oge-jury-kpi-empty">—</span>`;
        if (synthese.rangResume) {
            const {rang, source, nombreElements} = synthese.rangResume;
            const prefixe = source === "matieres" ? "~" : "";
            const contexte = source === "ues"
                ? `Rang moyen pondéré sur ${nombreElements} UE`
                : `Rang moyen sur ${nombreElements} matière(s)/pôle(s)`;
            rangHtml = this.rendreBadgeRangCompact(rang, contexte, prefixe);
        }

        const statsJauge: StatsOfficiellesLigne = {
            vous: synthese.moyenneEtudiant,
            promo: synthese.moyennePromo,
            min: synthese.minPromo,
            max: synthese.maxPromo,
            rang: synthese.rangResume?.rang ?? null
        };

        return `
            <section class="oge-jury-hero-panel" role="region" aria-label="Bilan officiel du jury">
                <div class="oge-jury-hero-head">
                    <span class="oge-jury-hero-title">Bilan officiel du jury</span>
                    <div class="oge-jury-hero-badges">
                        ${synthese.aAjustementJury ? `
                            <span class="oge-jury-adj-pill" title="Au moins une moyenne officielle comporte un astérisque (*) d'ajustement jury">* Ajusté par le jury</span>
                        ` : ""}
                        ${synthese.meilleurRang ? `
                            <span class="oge-jury-best-rank">
                                <span>Meilleur rang :</span>
                                ${this.rendreBadgeRangCompact(synthese.meilleurRang, "Meilleur classement obtenu sur ce semestre")}
                            </span>
                        ` : ""}
                    </div>
                </div>

                <div class="oge-jury-kpi-grid">
                    <div class="oge-jury-kpi">
                        <span class="oge-jury-kpi-label">Vous</span>
                        <div class="oge-jury-kpi-value-row">
                            <span class="oge-jury-kpi-value ${youColor}">${formatNote(synthese.moyenneEtudiant)}</span>
                            ${ecartHtml}
                        </div>
                    </div>
                    <div class="oge-jury-kpi">
                        <span class="oge-jury-kpi-label">Promo</span>
                        <div class="oge-jury-kpi-value-row">
                            <span class="oge-jury-kpi-value">${formatNote(synthese.moyennePromo)}</span>
                        </div>
                    </div>
                    <div class="oge-jury-kpi" title="Moyenne pondérée des minimums d'UE de la promotion">
                        <span class="oge-jury-kpi-label">Min</span>
                        <div class="oge-jury-kpi-value-row">
                            <span class="oge-jury-kpi-value">${formatNote(synthese.minPromo)}</span>
                        </div>
                    </div>
                    <div class="oge-jury-kpi" title="Moyenne pondérée des maximums d'UE de la promotion">
                        <span class="oge-jury-kpi-label">Max</span>
                        <div class="oge-jury-kpi-value-row">
                            <span class="oge-jury-kpi-value">${formatNote(synthese.maxPromo)}</span>
                        </div>
                    </div>
                    <div class="oge-jury-kpi">
                        <span class="oge-jury-kpi-label">Rang</span>
                        <div class="oge-jury-kpi-value-row">
                            ${rangHtml}
                        </div>
                    </div>
                </div>

                ${this.rendreJauge(statsJauge, "hero", "Positionnement semestriel sur 20")}

                <div class="oge-jury-gauge-legend" aria-hidden="true">
                    <span>0</span>
                    <span class="oge-jury-leg-item"><i class="is-range"></i>Étendue Min–Max</span>
                    <span class="oge-jury-leg-item"><i class="is-promo"></i>Promo</span>
                    <span class="oge-jury-leg-item"><i class="is-you ${youColor}"></i>Vous</span>
                    <span>20</span>
                </div>
            </section>
        `;
    }

    /** Rend la ligne compacte de stats jury + jauge sur la carte d'une UE. */
    public rendreStatsCarteUE(syntheseUE: SyntheseJuryUE): string {
        const s = syntheseUE.statsUE;
        if (!s) {
            return "";
        }
        return `
            <div class="oge-ue-jury-block">
                <div class="oge-ue-jury-metrics">
                    <span class="oge-ue-jm-item">Promo <b>${formatNote(s.promo)}</b>${formatEcart(s.vous, s.promo)}</span>
                    <span class="oge-ue-jm-item">Min <b>${formatNote(s.min)}</b></span>
                    <span class="oge-ue-jm-item">Max <b>${formatNote(s.max)}</b></span>
                    ${s.rang ? `<span class="oge-ue-jm-item is-rank">Rang ${this.rendreBadgeRangCompact(s.rang, "Classement de l'UE")}</span>` : ""}
                </div>
                ${this.rendreJauge(s, "compact", "Positionnement de l'UE sur 20")}
            </div>
        `;
    }

    /** Rend le bandeau compact des statistiques officielles d'un pôle déplié. */
    public rendreStatsEntetePole(statsPole: StatsOfficiellesLigne | null): string {
        if (!statsPole) {
            return "";
        }
        const youColor = DOMElementBuilder.GetColor(statsPole.vous);
        return `
            <div class="oge-pole-jury-bar" aria-label="Statistiques officielles du pôle">
                <span class="oge-pj-item">Vous <b class="${youColor}">${formatNote(statsPole.vous)}</b></span>
                <span class="oge-pj-item">Promo <b>${formatNote(statsPole.promo)}</b>${formatEcart(statsPole.vous, statsPole.promo)}</span>
                <span class="oge-pj-item">Min <b>${formatNote(statsPole.min)}</b></span>
                <span class="oge-pj-item">Max <b>${formatNote(statsPole.max)}</b></span>
                <span class="oge-pj-item is-rank">
                    Rang ${statsPole.rang ? this.rendreBadgeRangCompact(statsPole.rang, "Classement du pôle") : "<b>—</b>"}
                </span>
            </div>
        `;
    }

    /** Rend la barre 5 colonnes et sa micro-jauge sur une ressource ou SAÉ dépliée. */
    public rendreStatsRessource(statsRes: StatsOfficiellesLigne | null): string {
        if (!statsRes) {
            return "";
        }
        const youColor = DOMElementBuilder.GetColor(statsRes.vous);
        const adjStar = statsRes.estAjustee ? `<span class="oge-jury-adj-star" title="Note ajustée par le jury">*</span>` : "";
        return `
            <div class="oge-res-jury-strip" aria-label="Comparaison officielle de la matière avec la promotion">
                <div class="oge-res-jury-grid">
                    <div class="oge-res-jury-cell">
                        <span class="oge-rj-label">Vous</span>
                        <span class="oge-rj-val ${youColor}">${formatNote(statsRes.vous)}${adjStar}</span>
                    </div>
                    <div class="oge-res-jury-cell">
                        <span class="oge-rj-label">Promo</span>
                        <span class="oge-rj-val">${formatNote(statsRes.promo)}${formatEcart(statsRes.vous, statsRes.promo)}</span>
                    </div>
                    <div class="oge-res-jury-cell">
                        <span class="oge-rj-label">Min</span>
                        <span class="oge-rj-val">${formatNote(statsRes.min)}</span>
                    </div>
                    <div class="oge-res-jury-cell">
                        <span class="oge-rj-label">Max</span>
                        <span class="oge-rj-val">${formatNote(statsRes.max)}</span>
                    </div>
                    <div class="oge-res-jury-cell">
                        <span class="oge-rj-label">Rang</span>
                        <span class="oge-rj-val">${statsRes.rang ? this.rendreBadgeRangCompact(statsRes.rang, "Classement de la matière") : "—"}</span>
                    </div>
                </div>
                ${this.rendreJauge(statsRes, "mini", "Positionnement de la matière sur 20")}
            </div>
        `;
    }

    private rendreJauge(
        stats: StatsOfficiellesLigne,
        variante: "hero" | "compact" | "mini",
        libelleAria: string
    ): string {
        const hasRange = stats.min !== null && stats.max !== null;
        const minPct = stats.min !== null ? this.analyseur.calculerPositionPourcent(stats.min) : 0;
        const maxPct = stats.max !== null ? this.analyseur.calculerPositionPourcent(stats.max) : 100;
        const rangeLeft = Math.min(minPct, maxPct);
        const rangeWidth = Math.max(0, Math.abs(maxPct - minPct));
        const promoPct = stats.promo !== null ? this.analyseur.calculerPositionPourcent(stats.promo) : null;
        const vousPct = stats.vous !== null ? this.analyseur.calculerPositionPourcent(stats.vous) : null;
        const youColor = DOMElementBuilder.GetColor(stats.vous);

        const variantClass = variante === "hero" ? "" : (variante === "compact" ? " is-compact" : " is-mini");
        const descParts = [
            `Vous : ${formatNote(stats.vous)}/20`,
            `Promo : ${formatNote(stats.promo)}/20`,
            `Min : ${formatNote(stats.min)}`,
            `Max : ${formatNote(stats.max)}`
        ];
        const ariaDesc = escapeHtml(`${libelleAria} (${descParts.join(", ")})`);

        return `
            <div class="oge-jury-gauge${variantClass}" role="img" aria-label="${ariaDesc}">
                <div class="oge-jury-gauge-track">
                    ${hasRange ? `<div class="oge-jury-gauge-range" style="left: ${rangeLeft}%; width: ${rangeWidth}%;"></div>` : ""}
                    <div class="oge-jury-gauge-mid" title="Seuil 10/20"></div>
                    ${promoPct !== null ? `<div class="oge-jury-gauge-promo" style="left: ${promoPct}%;" title="Promo : ${formatNote(stats.promo)}"></div>` : ""}
                    ${vousPct !== null ? `<div class="oge-jury-gauge-you ${youColor}" style="left: ${vousPct}%;" title="Vous : ${formatNote(stats.vous)}"></div>` : ""}
                </div>
            </div>
        `;
    }
}
