/**
 * Service métier d'extraction et d'agrégation des statistiques officielles du jury
 * pour les semestres passés (`Vous`, `Promo`, `Min`, `Max`, `Rang`).
 * Module pur sans rendu HTML ni persistance (principe S).
 */
import {calculerMoyennePonderee, ElementPondere} from "../../../core/model/math/MoyennePonderee";
import {cleanText} from "../DomUtils";
import type {StoredSemester} from "./ParseurBilanHtml";

/** Colonnes statistiques officielles publiées par OGE post-jury. */
export type CleStatOfficielle = "vous" | "promo" | "min" | "max" | "rang";

/** Tonalité visuelle associée au classement dans la promotion. */
export type TonaliteRang = "excellent" | "bon" | "moyen" | "faible";

/** Classement chiffré de l'étudiant sur un effectif de promotion donné. */
export interface RangPromotion {
    readonly position: number;
    readonly effectif: number;
}

/** Ensemble des statistiques officielles lues sur une ligne du bilan OGE. */
export interface StatsOfficiellesLigne {
    readonly vous: number | null;
    readonly promo: number | null;
    readonly min: number | null;
    readonly max: number | null;
    readonly rang: RangPromotion | null;
    readonly estAjustee?: boolean;
}

/** Synthèse du rang moyen calculé pour un semestre clôturé. */
export interface ResumeRangSemestre {
    readonly rang: RangPromotion;
    readonly source: "ues" | "matieres";
    readonly nombreElements: number;
}

/** Statistiques officielles regroupées pour une UE et ses composantes. */
export interface SyntheseJuryUE {
    readonly ueIndex: number;
    readonly statsUE: StatsOfficiellesLigne | null;
    readonly statsPoleCC: StatsOfficiellesLigne | null;
    readonly statsPoleSAE: StatsOfficiellesLigne | null;
    readonly statsRessources: ReadonlyArray<StatsOfficiellesLigne | null>;
}

/** Synthèse complète des statistiques jury pour un semestre passé. */
export interface SyntheseJurySemestre {
    readonly moyenneEtudiant: number | null;
    readonly moyennePromo: number | null;
    readonly ecartPromo: number | null;
    readonly minPromo: number | null;
    readonly maxPromo: number | null;
    readonly rangResume: ResumeRangSemestre | null;
    readonly meilleurRang: RangPromotion | null;
    readonly aAjustementJury: boolean;
    readonly ues: readonly SyntheseJuryUE[];
}

/** Seuils configurables de coloration des rangs (principe OCP). */
export interface SeuilsTonaliteRang {
    readonly excellentMaxRatio: number;
    readonly bonMaxRatio: number;
    readonly moyenMaxRatio: number;
}

/** Seuils par défaut par quartiles de promotion (Top 25 %, 50 %, 75 %). */
export const SEUILS_TONALITE_RANG_DEFAUT: SeuilsTonaliteRang = {
    excellentMaxRatio: 0.25,
    bonMaxRatio: 0.50,
    moyenMaxRatio: 0.75
};

/** Contrat d'analyse et de calcul des statistiques jury (principe D). */
export interface IAnalyseurStatistiquesJury {
    lireOrdreColonnes(cellulesStatsEntete: readonly Element[]): ReadonlyArray<CleStatOfficielle | null>;
    parserRang(texte: string): RangPromotion | null;
    parserStatsEnteteUE(
        cellulesStatsEntete: readonly Element[],
        ordre: ReadonlyArray<CleStatOfficielle | null>
    ): StatsOfficiellesLigne | null;
    parserStatsLigne(
        ligne: Element | null | undefined,
        ordre: ReadonlyArray<CleStatOfficielle | null>
    ): StatsOfficiellesLigne | null;
    calculerTonaliteRang(rang: RangPromotion): TonaliteRang;
    calculerPercentileRang(rang: RangPromotion): number;
    calculerPositionPourcent(valeur: number, echelleMax?: number): number;
    construireSyntheseSemestre(semestre: StoredSemester | null | undefined): SyntheseJurySemestre | null;
}

const CLES_PAR_LIBELLE: Readonly<Record<string, CleStatOfficielle>> = {
    vous: "vous",
    promo: "promo",
    mini: "min",
    min: "min",
    maxi: "max",
    max: "max",
    rang: "rang"
};

function arrondir2(valeur: number): number {
    return Math.round((valeur + 1e-9) * 100) / 100;
}

function parserNombreCellule(texte: string): number | null {
    const nettoye = cleanText(texte);
    if (!nettoye) {
        return null;
    }
    const match = nettoye.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
    if (!match) {
        return null;
    }
    const valeur = parseFloat(match[0]);
    return Number.isFinite(valeur) ? valeur : null;
}

function extraireCellulesStatsLigne(ligne: Element): Element[] {
    return Array.from(ligne.children)
        .filter(c => (c.tagName === "TD" || c.tagName === "TH") && !c.hasAttribute("data-oge-cell"))
        .slice(1);
}

function normaliserCleRessource(nom: string): string {
    return cleanText(nom.replace(/\(\s*\d+(?:[.,]\d+)?\s*\)\s*$/, "")).toLowerCase();
}

function contientAuMoinsUneStat(stats: StatsOfficiellesLigne): boolean {
    return stats.vous !== null
        || stats.promo !== null
        || stats.min !== null
        || stats.max !== null
        || stats.rang !== null;
}

/**
 * Analyseur des statistiques officielles OGE publiées après jury (`Vous`, `Promo`, `Min`, `Max`, `Rang`).
 */
export class AnalyseurStatistiquesJury implements IAnalyseurStatistiquesJury {
    private readonly seuils: SeuilsTonaliteRang;

    /**
     * Crée un analyseur avec les seuils de tonalité configurés (OCP).
     *
     * @param seuils Seuils de ratio `position / effectif` pour qualifier un rang.
     */
    public constructor(seuils: SeuilsTonaliteRang = SEUILS_TONALITE_RANG_DEFAUT) {
        this.seuils = seuils;
    }

    /** Déduit l'ordre sémantique des colonnes statistiques depuis l'en-tête d'une table d'UE */
    public lireOrdreColonnes(cellulesStatsEntete: readonly Element[]): ReadonlyArray<CleStatOfficielle | null> {
        return cellulesStatsEntete.map((td) => {
            if (td.hasAttribute("data-oge-cell")) {
                return null;
            }
            const labelEl = td.querySelector("div");
            const brutLabel = labelEl
                ? cleanText(labelEl.textContent)
                : (cleanText(td.textContent).split(/\s+/)[0] ?? "");
            const cle = brutLabel.toLowerCase();
            return CLES_PAR_LIBELLE[cle] ?? null;
        });
    }

    /** Extrait un classement `position/effectif` depuis un texte DOM */
    public parserRang(texte: string): RangPromotion | null {
        const nettoye = cleanText(texte);
        if (!nettoye) {
            return null;
        }
        const match = nettoye.match(/(\d+)\s*\/\s*(\d+)/);
        if (!match) {
            return null;
        }
        const position = parseInt(match[1], 10);
        const effectif = parseInt(match[2], 10);
        if (!Number.isFinite(position) || !Number.isFinite(effectif)) {
            return null;
        }
        if (position < 1 || effectif < 1 || position > effectif) {
            return null;
        }
        return {position, effectif};
    }

    /** Extrait les statistiques officielles portées par les cellules d'en-tête d'une UE */
    public parserStatsEnteteUE(
        cellulesStatsEntete: readonly Element[],
        ordre: ReadonlyArray<CleStatOfficielle | null>
    ): StatsOfficiellesLigne | null {
        let vous: number | null = null;
        let promo: number | null = null;
        let min: number | null = null;
        let max: number | null = null;
        let rang: RangPromotion | null = null;
        let estAjustee = false;

        cellulesStatsEntete.forEach((td, index) => {
            const cle = ordre[index];
            if (!cle) {
                return;
            }
            const labelEl = td.querySelector("div");
            const labelTexte = cleanText(labelEl?.textContent);
            let valeurTexte = cleanText(td.textContent);
            if (labelTexte) {
                valeurTexte = cleanText(valeurTexte.replace(labelTexte, ""));
            }

            if (cle === "rang") {
                rang = this.parserRang(valeurTexte);
                return;
            }

            if (cle === "vous" && valeurTexte.includes("*")) {
                estAjustee = true;
            }

            const valeur = parserNombreCellule(valeurTexte.replace(/\*/g, ""));
            if (cle === "vous") {
                vous = valeur;
            } else if (cle === "promo") {
                promo = valeur;
            } else if (cle === "min") {
                min = valeur;
            } else if (cle === "max") {
                max = valeur;
            }
        });

        const resultat: StatsOfficiellesLigne = {
            vous,
            promo,
            min,
            max,
            rang,
            estAjustee: estAjustee || undefined
        };
        return contientAuMoinsUneStat(resultat) ? resultat : null;
    }

    /** Extrait les statistiques officielles d'une ligne de pôle ou de ressource/SAÉ */
    public parserStatsLigne(
        ligne: Element | null | undefined,
        ordre: ReadonlyArray<CleStatOfficielle | null>
    ): StatsOfficiellesLigne | null {
        if (!ligne || ordre.length === 0) {
            return null;
        }
        const cellules = extraireCellulesStatsLigne(ligne);
        if (cellules.length === 0) {
            return null;
        }

        let vous: number | null = null;
        let promo: number | null = null;
        let min: number | null = null;
        let max: number | null = null;
        let rang: RangPromotion | null = null;
        let estAjustee = false;

        cellules.forEach((td, index) => {
            const cle = ordre[index];
            if (!cle) {
                return;
            }
            const texte = cleanText(td.textContent);
            if (!texte) {
                return;
            }
            if (cle === "rang") {
                rang = this.parserRang(texte);
                return;
            }
            if (cle === "vous" && texte.includes("*")) {
                estAjustee = true;
            }
            const valeur = parserNombreCellule(texte.replace(/\*/g, ""));
            if (cle === "vous") {
                vous = valeur;
            } else if (cle === "promo") {
                promo = valeur;
            } else if (cle === "min") {
                min = valeur;
            } else if (cle === "max") {
                max = valeur;
            }
        });

        const resultat: StatsOfficiellesLigne = {
            vous,
            promo,
            min,
            max,
            rang,
            estAjustee: estAjustee || undefined
        };
        return contientAuMoinsUneStat(resultat) ? resultat : null;
    }

    /** Qualifie un classement selon les seuils configurés */
    public calculerTonaliteRang(rang: RangPromotion): TonaliteRang {
        const ratio = rang.effectif > 0 ? rang.position / rang.effectif : 1;
        if (ratio <= this.seuils.excellentMaxRatio) {
            return "excellent";
        }
        if (ratio <= this.seuils.bonMaxRatio) {
            return "bon";
        }
        if (ratio <= this.seuils.moyenMaxRatio) {
            return "moyen";
        }
        return "faible";
    }

    /** Calcule le pourcentage supérieur (« Top X % ») correspondant à un rang */
    public calculerPercentileRang(rang: RangPromotion): number {
        if (rang.effectif <= 0) {
            return 100;
        }
        return Math.max(1, Math.min(100, Math.ceil((rang.position / rang.effectif) * 100)));
    }

    /** Convertit une note sur 20 en position en pourcentage dans `[0, 100]` */
    public calculerPositionPourcent(valeur: number, echelleMax: number = 20): number {
        if (!Number.isFinite(valeur) || !Number.isFinite(echelleMax) || echelleMax <= 0) {
            return 0;
        }
        const pourcent = (valeur / echelleMax) * 100;
        const borne = Math.max(0, Math.min(100, pourcent));
        return Math.round(borne * 10) / 10;
    }

    /**
     * Agrège les statistiques officielles d'un semestre clôturé pour le tableau de bord Max.
     * Retourne `null` pour tout semestre encore en cours (`state !== "final"`).
     */
    public construireSyntheseSemestre(semestre: StoredSemester | null | undefined): SyntheseJurySemestre | null {
        if (!semestre || semestre.state !== "final" || semestre.ues.length === 0) {
            return null;
        }

        const ues: SyntheseJuryUE[] = semestre.ues.map((u, ueIndex) => {
            const statsUE: StatsOfficiellesLigne | null = u.statsJury ?? (
                u.value !== null || u.promo !== null
                    ? {
                        vous: u.value,
                        promo: u.promo,
                        min: null,
                        max: null,
                        rang: null
                    }
                    : null
            );
            return {
                ueIndex,
                statsUE,
                statsPoleCC: u.statsPoleCC ?? null,
                statsPoleSAE: u.statsPoleSAE ?? null,
                statsRessources: u.resources.map(r => r.statsJury ?? null)
            };
        });

        const possedeAuMoinsUneStat = ues.some(u =>
            u.statsUE !== null
            || u.statsPoleCC !== null
            || u.statsPoleSAE !== null
            || u.statsRessources.some(sr => sr !== null)
        );
        if (!possedeAuMoinsUneStat) {
            return null;
        }

        const itemsVous: ElementPondere[] = [];
        const itemsPromo: ElementPondere[] = [];
        const itemsMin: ElementPondere[] = [];
        const itemsMax: ElementPondere[] = [];
        const rangsUE: RangPromotion[] = [];
        const rangsPoles: RangPromotion[] = [];
        const rangsMatiereParCle = new Map<string, RangPromotion>();
        let aAjustementJury = false;

        semestre.ues.forEach((ue, idx) => {
            const synthUE = ues[idx];
            const coeff = ue.coef > 0 ? ue.coef : 1;
            const sUE = synthUE.statsUE;

            if (sUE) {
                if (sUE.vous !== null) {
                    itemsVous.push({moyenne: sUE.vous, coefficient: coeff});
                }
                if (sUE.promo !== null) {
                    itemsPromo.push({moyenne: sUE.promo, coefficient: coeff});
                }
                if (sUE.min !== null) {
                    itemsMin.push({moyenne: sUE.min, coefficient: coeff});
                }
                if (sUE.max !== null) {
                    itemsMax.push({moyenne: sUE.max, coefficient: coeff});
                }
                if (sUE.rang) {
                    rangsUE.push(sUE.rang);
                }
                if (sUE.estAjustee) {
                    aAjustementJury = true;
                }
            }

            if (synthUE.statsPoleCC?.rang) {
                rangsPoles.push(synthUE.statsPoleCC.rang);
            }
            if (synthUE.statsPoleSAE?.rang) {
                rangsPoles.push(synthUE.statsPoleSAE.rang);
            }

            ue.resources.forEach((res, rIdx) => {
                const sRes = synthUE.statsRessources[rIdx];
                if (sRes?.estAjustee) {
                    aAjustementJury = true;
                }
                if (sRes?.rang) {
                    const cle = normaliserCleRessource(res.name) || `ue${idx}_r${rIdx}`;
                    if (!rangsMatiereParCle.has(cle)) {
                        rangsMatiereParCle.set(cle, sRes.rang);
                    }
                }
            });
        });

        const moyenneEtudiantRaw = calculerMoyennePonderee(itemsVous) ?? semestre.average;
        const moyennePromoRaw = calculerMoyennePonderee(itemsPromo) ?? semestre.promo;
        const minPromoRaw = calculerMoyennePonderee(itemsMin);
        const maxPromoRaw = calculerMoyennePonderee(itemsMax);

        const moyenneEtudiant = moyenneEtudiantRaw !== null ? arrondir2(moyenneEtudiantRaw) : null;
        const moyennePromo = moyennePromoRaw !== null ? arrondir2(moyennePromoRaw) : null;
        const minPromo = minPromoRaw !== null ? arrondir2(minPromoRaw) : null;
        const maxPromo = maxPromoRaw !== null ? arrondir2(maxPromoRaw) : null;
        const ecartPromo = moyenneEtudiant !== null && moyennePromo !== null
            ? arrondir2(moyenneEtudiant - moyennePromo)
            : null;

        let rangResume: ResumeRangSemestre | null = null;
        if (rangsUE.length > 0) {
            const avgPos = Math.round(rangsUE.reduce((acc, r) => acc + r.position, 0) / rangsUE.length);
            const avgEff = Math.round(rangsUE.reduce((acc, r) => acc + r.effectif, 0) / rangsUE.length);
            rangResume = {
                rang: {position: Math.max(1, avgPos), effectif: Math.max(1, avgPos, avgEff)},
                source: "ues",
                nombreElements: rangsUE.length
            };
        } else {
            const rangsMatiere = Array.from(rangsMatiereParCle.values());
            const sourceList = rangsMatiere.length > 0 ? rangsMatiere : rangsPoles;
            if (sourceList.length > 0) {
                const avgPos = Math.round(sourceList.reduce((acc, r) => acc + r.position, 0) / sourceList.length);
                const avgEff = Math.round(sourceList.reduce((acc, r) => acc + r.effectif, 0) / sourceList.length);
                rangResume = {
                    rang: {position: Math.max(1, avgPos), effectif: Math.max(1, avgPos, avgEff)},
                    source: "matieres",
                    nombreElements: sourceList.length
                };
            }
        }

        const tousLesRangs: RangPromotion[] = [
            ...rangsUE,
            ...rangsPoles,
            ...Array.from(rangsMatiereParCle.values())
        ];
        let meilleurRang: RangPromotion | null = null;
        for (const r of tousLesRangs) {
            if (!meilleurRang || (r.position / r.effectif) < (meilleurRang.position / meilleurRang.effectif)) {
                meilleurRang = r;
            }
        }

        return {
            moyenneEtudiant,
            moyennePromo,
            ecartPromo,
            minPromo,
            maxPromo,
            rangResume,
            meilleurRang,
            aAjustementJury,
            ues
        };
    }
}
