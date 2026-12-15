import {EvaluateurValidationBUT, StatutCompetenceAnnuelle} from "../../../core/model/validation/EvaluateurValidationBUT";
import {StoredSemester, StoredTabInfo} from "./ParseurBilanHtml";

export interface JourneySlot {
    n: number;
    sem: StoredSemester | null;
    tab: StoredTabInfo | null;
    state: "final" | "ongoing" | "missing" | "future";
}

export interface JourneyCompRow {
    comp: number;
    short: string;
    name: string;
    values: (number | null)[];
}

export interface JourneyYearRow {
    comp: number;
    short: string;
    a: number | null;
    b: number | null;
    rcue: number | null;
    target: number | null;
    floor: number | null;
    statut: StatutCompetenceAnnuelle;
    status: "ok" | "warn" | "bad" | "none";
    blocked: boolean;
    raisonBlocage: string | null;
}

export interface JourneyYear {
    year: number;
    odd: JourneySlot;
    even: JourneySlot;
    rows: JourneyYearRow[];
    verdict: {
        ok: number;
        total: number;
        allAbove8: boolean;
        final: boolean;
        year: boolean;
        passage: boolean;
        aBlocage: boolean;
        resumeStatut: string;
    } | null;
}

export interface JourneyData {
    slots: JourneySlot[];
    comps: JourneyCompRow[];
    years: JourneyYear[];
    overall: (number | null)[];
    promo: (number | null)[];
}

export interface SurchargeSemestreActif {
    key: string;
    ueAverages: (number | null)[];
    semesterAvg: number | null;
}

/**
 * Calculateur pur du parcours inter-semestres (S1 à S6) et des bilans annuels
 * BUT 1 / BUT 2 / BUT 3 (principe S).
 */
export class CalculateurParcours {
    private readonly evaluateur: EvaluateurValidationBUT;

    /**
     * Initialise le calculateur de parcours avec un évaluateur de règles BUT.
     *
     * @param evaluateur Évaluateur des règles métier BUT.
     */
    public constructor(evaluateur: EvaluateurValidationBUT) {
        this.evaluateur = evaluateur;
    }

    /**
     * Calcule la synthèse complète du parcours (semestres, compétences, RCUE, dettes et verdicts annuels).
     *
     * @param cache Dictionnaire des semestres enregistrés par clé d'onglet.
     * @param tabs Liste ordonnée des onglets OGE connus.
     * @param surchargeActif Éventuelle surcharge simulée du semestre actif.
     */
    public calculerParcours(
        cache: Readonly<Record<string, StoredSemester>>,
        tabs: readonly StoredTabInfo[],
        surchargeActif?: SurchargeSemestreActif
    ): JourneyData {
        const effectiveCache: Record<string, StoredSemester> = {};
        Object.entries(cache).forEach(([k, v]) => {
            effectiveCache[k] = v;
        });

        if (surchargeActif && effectiveCache[surchargeActif.key]) {
            const base = effectiveCache[surchargeActif.key];
            effectiveCache[surchargeActif.key] = {
                ...base,
                average: surchargeActif.semesterAvg !== null ? surchargeActif.semesterAvg : base.average,
                ues: base.ues.map((u, idx) => {
                    const simVal = surchargeActif.ueAverages[idx];
                    return {
                        ...u,
                        value: simVal !== null && simVal !== undefined && Number.isFinite(simVal) ? simVal : u.value
                    };
                })
            };
        }

        const bySem: Record<number, StoredSemester> = {};
        Object.values(effectiveCache).forEach(s => {
            if (!s || !s.semester) {
                return;
            }
            const cur = bySem[s.semester];
            if (!cur || (s.year || "") >= (cur.year || "")) {
                bySem[s.semester] = s;
            }
        });

        const tabBySem: Record<number, StoredTabInfo> = {};
        tabs.forEach(t => {
            if (t.semester) {
                tabBySem[t.semester] = t;
            }
        });

        const slots: JourneySlot[] = [];
        for (let n = 1; n <= 6; n++) {
            const sem = bySem[n] ?? null;
            const tab = tabBySem[n] ?? null;
            let state: JourneySlot["state"] = "future";
            if (sem) {
                state = sem.state;
            } else if (tab) {
                state = "missing";
            }
            slots.push({n, sem, tab, state});
        }

        const compsMap = new Map<number, JourneyCompRow>();
        slots.forEach(sl => {
            if (!sl.sem) {
                return;
            }
            sl.sem.ues.forEach(ue => {
                let row = compsMap.get(ue.comp);
                if (!row) {
                    row = {
                        comp: ue.comp,
                        short: ue.short,
                        name: ue.name,
                        values: Array(6).fill(null)
                    };
                    compsMap.set(ue.comp, row);
                }
                row.values[sl.n - 1] = ue.value;
            });
        });

        let historiqueBUT1: ReadonlyMap<number, number | null> | undefined;
        const years: JourneyYear[] = [];
        for (let y = 1; y <= 3; y++) {
            const odd = slots[2 * y - 2];
            const even = slots[2 * y - 1];
            if (!odd.sem && !even.sem) {
                years.push({year: y, odd, even, rows: [], verdict: null});
                continue;
            }

            const compSet = new Set<number>();
            [odd, even].forEach(sl => sl.sem?.ues.forEach(u => compSet.add(u.comp)));
            const compList = Array.from(compSet).sort((a, b) => a - b);

            const donneesAnnuees = compList.map(comp => {
                const ua = odd.sem?.ues.find(u => u.comp === comp);
                const ub = even.sem?.ues.find(u => u.comp === comp);
                return {
                    comp,
                    short: (ua || ub)?.short || `C${comp}`,
                    moyenneSemestreImpair: ua?.value ?? null,
                    moyenneSemestrePair: ub?.value ?? null
                };
            });

            const bilan = this.evaluateur.evaluerBilanAnnuel(
                y,
                donneesAnnuees.map(d => ({
                    competence: d.comp,
                    moyenneSemestreImpair: d.moyenneSemestreImpair,
                    moyenneSemestrePair: d.moyenneSemestrePair
                })),
                y === 2 ? historiqueBUT1 : undefined
            );

            if (y === 1) {
                historiqueBUT1 = new Map(bilan.lignes.map(l => [l.competence, l.moyenneRCUE]));
            }

            const rows: JourneyYearRow[] = bilan.lignes.map((ligne, idx) => {
                let status: "ok" | "warn" | "bad" | "none" = "none";
                if (ligne.statut === "validee") {
                    status = "ok";
                } else if (ligne.statut === "compensable") {
                    status = "warn";
                } else if (ligne.statut !== "en_attente") {
                    status = "bad";
                }

                return {
                    comp: ligne.competence,
                    short: donneesAnnuees[idx].short,
                    a: ligne.moyenneSemestreImpair,
                    b: ligne.moyenneSemestrePair,
                    rcue: ligne.moyenneRCUE,
                    target: ligne.objectifValidation,
                    floor: ligne.plancherEliminatoire,
                    statut: ligne.statut,
                    status,
                    blocked: ligne.bloquee,
                    raisonBlocage: ligne.raisonBlocage
                };
            });

            const verdict: JourneyYear["verdict"] = bilan.complet
                ? {
                    ok: bilan.nombreValidees,
                    total: bilan.nombreTotal,
                    allAbove8: bilan.aucuneSousSeuilEliminatoire,
                    final: odd.state === "final" && even.state === "final",
                    year: bilan.anneeValidee,
                    passage: bilan.passageAutorise,
                    aBlocage: bilan.aBlocage,
                    resumeStatut: bilan.resumeStatut
                }
                : null;

            years.push({year: y, odd, even, rows, verdict});
        }

        return {
            slots,
            comps: Array.from(compsMap.values()).sort((a, b) => a.comp - b.comp),
            years,
            overall: slots.map(sl => sl.sem?.average ?? null),
            promo: slots.map(sl => sl.sem?.promo ?? null)
        };
    }
}
