/**
 * Évaluateur métier des règles de validation du BUT (semestres, RCUE annuels, BUT 1/2/3 et ECTS).
 */
import {UE} from "../elements/UE";
import {
    INFO_COMPETENCE_TERMINALE_BUT2,
    INFO_DETTE_BUT1_NON_VALIDEE,
    INFO_VALIDATION_STRICTE_BUT3,
    IReglesValidationBUT,
    REGLES_BUT_PAR_DEFAUT
} from "./ReglesValidationBUT";

/** Données annuelles d'une compétence sur les deux semestres d'une année de BUT. */
export interface DonneesCompetenceAnnuelle {
    /** Numéro de la compétence (1 à 6). */
    readonly competence: number;
    /** Moyenne obtenue au semestre impair (S1, S3 ou S5), ou `null` si absente. */
    readonly moyenneSemestreImpair: number | null;
    /** Moyenne obtenue au semestre pair (S2, S4 ou S6), ou `null` si absente. */
    readonly moyenneSemestrePair: number | null;
}

/** Statut détaillé d'une compétence sur un bilan annuel RCUE. */
export type StatutCompetenceAnnuelle =
    | "validee"
    | "compensable"
    | "eliminatoire"
    | "bloquee_dette_but1"
    | "bloquee_terminale_but2"
    | "non_validee_but3"
    | "en_attente";

/** Résultat détaillé d'une compétence pour une année donnée de BUT. */
export interface LigneCompetenceAnnuelleBUT {
    readonly competence: number;
    readonly moyenneSemestreImpair: number | null;
    readonly moyenneSemestrePair: number | null;
    readonly moyenneRCUE: number | null;
    readonly objectifValidation: number | null;
    readonly plancherEliminatoire: number | null;
    readonly statut: StatutCompetenceAnnuelle;
    readonly bloquee: boolean;
    readonly raisonBlocage: string | null;
}

/** Verdict annuel complet calculé selon les règles BUT. */
export interface ResultatBilanAnnuelBUT {
    readonly anneeBUT: number;
    readonly lignes: readonly LigneCompetenceAnnuelleBUT[];
    readonly nombreValidees: number;
    readonly nombreTotal: number;
    readonly aucuneSousSeuilEliminatoire: boolean;
    readonly complet: boolean;
    readonly anneeValidee: boolean;
    readonly passageAutorise: boolean;
    readonly aBlocage: boolean;
    readonly resumeStatut: string;
}

/** Données d'une compétence pour l'évaluation d'un semestre en cours. */
export interface DonneesCompetenceSemestre {
    readonly competence: number;
    readonly moyenne: number | null;
}

/** Statut synthétique d'un semestre affiché dans le tableau de bord. */
export type StatutSemestre = "valide" | "passe" | "bloque" | "invalide";

/** Résultat d'évaluation d'un semestre au regard des règles BUT par compétence. */
export interface ResultatValidationSemestre {
    readonly statut: StatutSemestre;
    readonly libelle: string;
    readonly infobulle: string;
    readonly nombreValidees: number;
    readonly nombreTotal: number;
    readonly competencesBloquees: ReadonlyMap<number, string>;
}

/** Résultat du calcul des crédits ECTS lorsqu'ils sont connus. */
export interface ResultatECTS {
    readonly acquis: number;
    readonly total: number;
}

/**
 * Applique les règles de validation du BUT (RCUE par compétence, non-répétition entre BUT 1 et BUT 2,
 * compétences terminales en BUT 2, absence de tolérance 8–10 en BUT 3 et ECTS configurables).
 */
export class EvaluateurValidationBUT {
    private readonly regles: IReglesValidationBUT;
    private readonly anneesCompensation: ReadonlySet<number>;

    /**
     * Crée un évaluateur paramétré par une politique de validation.
     *
     * @param regles Règles de seuils, de compensation et de résolution ECTS.
     */
    public constructor(regles: IReglesValidationBUT = REGLES_BUT_PAR_DEFAUT) {
        this.regles = regles;
        this.anneesCompensation = regles.anneesAvecCompensation ?? new Set<number>([1, 2]);
    }

    /**
     * Évalue le bilan annuel (RCUE) d'une année de BUT.
     *
     * @param anneeBUT Année de BUT évaluée (`1`, `2` ou `3`).
     * @param competencesAnnee Liste des compétences de l'année avec leurs moyennes semestrielles.
     * @param historiqueAnneePrecedente Moyennes RCUE de l'année précédente (utilisé en BUT 2 pour vérifier les dettes BUT 1).
     */
    public evaluerBilanAnnuel(
        anneeBUT: number,
        competencesAnnee: readonly DonneesCompetenceAnnuelle[],
        historiqueAnneePrecedente?: ReadonlyMap<number, number | null>
    ): ResultatBilanAnnuelBUT {
        const {seuilValidation, seuilEliminatoire, ratioMinimumValidation, competencesTerminalesParAnnee} = this.regles;
        const compensationAutorisee = this.anneesCompensation.has(anneeBUT);
        const terminales = competencesTerminalesParAnnee.get(anneeBUT);

        const lignes: LigneCompetenceAnnuelleBUT[] = competencesAnnee.map(comp => {
            const a = comp.moyenneSemestreImpair;
            const b = comp.moyenneSemestrePair;
            const moyenneRCUE = (a !== null && b !== null) ? (a + b) / 2 : null;
            const objectifValidation = (a !== null && b === null) ? Math.max(0, 2 * seuilValidation - a) : null;
            const plancherEliminatoire = (a !== null && b === null && compensationAutorisee)
                ? Math.max(0, 2 * seuilEliminatoire - a)
                : null;

            const detteBUT1 = this.aDetteAnneePrecedente(anneeBUT, comp.competence, historiqueAnneePrecedente);
            const estTerminale = Boolean(terminales?.has(comp.competence));

            let statut: StatutCompetenceAnnuelle = "en_attente";
            let bloquee = false;
            let raisonBlocage: string | null = null;

            if (moyenneRCUE !== null) {
                if (moyenneRCUE >= seuilValidation) {
                    statut = "validee";
                } else if (detteBUT1) {
                    statut = "bloquee_dette_but1";
                    bloquee = true;
                    raisonBlocage = INFO_DETTE_BUT1_NON_VALIDEE;
                } else if (estTerminale) {
                    statut = "bloquee_terminale_but2";
                    bloquee = true;
                    raisonBlocage = INFO_COMPETENCE_TERMINALE_BUT2;
                } else if (!compensationAutorisee) {
                    statut = moyenneRCUE < seuilEliminatoire ? "eliminatoire" : "non_validee_but3";
                    raisonBlocage = INFO_VALIDATION_STRICTE_BUT3;
                } else if (moyenneRCUE >= seuilEliminatoire) {
                    statut = "compensable";
                } else {
                    statut = "eliminatoire";
                }
            }

            return {
                competence: comp.competence,
                moyenneSemestreImpair: a,
                moyenneSemestrePair: b,
                moyenneRCUE,
                objectifValidation,
                plancherEliminatoire,
                statut,
                bloquee,
                raisonBlocage
            };
        });

        const complet = lignes.length > 0 && lignes.every(l => l.moyenneRCUE !== null);
        const nombreTotal = lignes.length;
        const nombreValidees = lignes.filter(l => l.moyenneRCUE !== null && l.moyenneRCUE >= seuilValidation).length;
        const aucuneSousSeuilEliminatoire = lignes.every(l => l.moyenneRCUE === null || l.moyenneRCUE >= seuilEliminatoire);
        const aBlocage = lignes.some(l => l.bloquee);
        const anneeValidee = complet && nombreValidees === nombreTotal;
        const ratioAtteint = nombreTotal > 0 && (nombreValidees / nombreTotal) > ratioMinimumValidation;

        const passageAutorise = complet && (
            compensationAutorisee
                ? (ratioAtteint && aucuneSousSeuilEliminatoire && !aBlocage)
                : anneeValidee
        );

        let resumeStatut = "Bilan annuel incomplet";
        if (complet) {
            if (anneeValidee) {
                resumeStatut = "Année validée";
            } else if (aBlocage) {
                resumeStatut = anneeBUT >= 3
                    ? "Diplôme non validé (toutes les compétences doivent être ≥ 10)"
                    : "Passage bloqué (dette BUT 1 ou compétence terminale < 10)";
            } else if (passageAutorise) {
                resumeStatut = "Passage autorisé par compensation RCUE";
            } else {
                resumeStatut = "Passage non autorisé";
            }
        }

        return {
            anneeBUT,
            lignes,
            nombreValidees,
            nombreTotal,
            aucuneSousSeuilEliminatoire,
            complet,
            anneeValidee,
            passageAutorise,
            aBlocage,
            resumeStatut
        };
    }

    /**
     * Évalue un semestre en cours par compétence (et en tenant compte du RCUE et du BUT 1 si disponibles).
     *
     * @param numeroSemestre Numéro du semestre (`1` à `6`), ou `null` si indéterminé.
     * @param competences Compétences du semestre avec leurs moyennes courantes.
     * @param competencesAutreSemestreAnnee Moyennes des compétences de l'autre semestre de la même année.
     * @param historiqueBUT1 Moyennes RCUE annuelles de BUT 1 (pour détecter une dette non soldée en BUT 2).
     */
    public evaluerSemestreEnCours(
        numeroSemestre: number | null,
        competences: readonly DonneesCompetenceSemestre[],
        competencesAutreSemestreAnnee?: ReadonlyMap<number, number | null>,
        historiqueBUT1?: ReadonlyMap<number, number | null>
    ): ResultatValidationSemestre {
        const {seuilValidation, seuilEliminatoire, ratioMinimumValidation, competencesTerminalesParAnnee} = this.regles;
        const anneeBUT = numeroSemestre !== null && numeroSemestre > 0 ? Math.ceil(numeroSemestre / 2) : 1;
        const compensationAutorisee = this.anneesCompensation.has(anneeBUT);
        const terminales = competencesTerminalesParAnnee.get(anneeBUT);

        const competencesBloquees = new Map<number, string>();
        let nombreValidees = 0;
        let nombreSousEliminatoire = 0;

        for (const comp of competences) {
            const valSem = comp.moyenne;
            const valAutreSem = competencesAutreSemestreAnnee?.get(comp.competence) ?? null;
            const moyenneReference = (valSem !== null && valAutreSem !== null) ? (valSem + valAutreSem) / 2 : valSem;

            if (moyenneReference !== null) {
                if (moyenneReference >= seuilValidation) {
                    nombreValidees++;
                } else {
                    if (moyenneReference < seuilEliminatoire) {
                        nombreSousEliminatoire++;
                    }

                    const detteBUT1 = this.aDetteAnneePrecedente(anneeBUT, comp.competence, historiqueBUT1);
                    const estTerminaleActive = Boolean(terminales?.has(comp.competence)) && (numeroSemestre === 4 || valAutreSem !== null);

                    if (detteBUT1) {
                        competencesBloquees.set(comp.competence, INFO_DETTE_BUT1_NON_VALIDEE);
                    } else if (estTerminaleActive) {
                        competencesBloquees.set(comp.competence, INFO_COMPETENCE_TERMINALE_BUT2);
                    }
                }
            }
        }

        const nombreTotal = competences.length;
        const toutesValidees = nombreTotal > 0 && nombreValidees === nombreTotal;
        const aBlocage = competencesBloquees.size > 0;
        const ratioAtteint = nombreTotal > 0 && (nombreValidees / nombreTotal) > ratioMinimumValidation;

        let statut: StatutSemestre;
        let libelle: string;
        let infobulle: string;

        if (aBlocage) {
            statut = "bloque";
            libelle = "Bloqué";
            infobulle = Array.from(competencesBloquees.values())[0] ?? INFO_COMPETENCE_TERMINALE_BUT2;
        } else if (toutesValidees) {
            statut = "valide";
            libelle = "Valide";
            infobulle = "Toutes les compétences atteignent au moins 10/20.";
        } else if (!compensationAutorisee) {
            statut = "invalide";
            libelle = "Invalide";
            infobulle = INFO_VALIDATION_STRICTE_BUT3;
        } else if (ratioAtteint && nombreSousEliminatoire === 0) {
            statut = "passe";
            libelle = "Passe";
            infobulle = "Plus de la moitié des compétences ≥ 10/20 et aucune sous 8/20 (sous réserve du bilan annuel RCUE et de l'absence de compétence à 8–10 répétée).";
        } else {
            statut = "invalide";
            libelle = "Invalide";
            infobulle = "Moins de la moitié des compétences ≥ 10/20 ou au moins une compétence sous 8/20.";
        }

        return {
            statut,
            libelle,
            infobulle,
            nombreValidees,
            nombreTotal,
            competencesBloquees
        };
    }

    /**
     * Calcule les crédits ECTS acquis et totaux à partir des crédits explicitement connus par UE.
     * Retourne `null` si aucun crédit ECTS n'est fourni par OGE ou par un résolveur configuré.
     *
     * @param ues Liste des UE du semestre.
     * @param moyennesUE Moyennes optionnelles à utiliser (par ex. issues d'une simulation).
     */
    public calculerEctsValides(
        ues: readonly UE[],
        moyennesUE?: readonly (number | null)[]
    ): ResultatECTS | null {
        let total = 0;
        let acquis = 0;
        let aEctsRenseignes = false;

        ues.forEach((ue, idx) => {
            const ectsUE = this.regles.resoudreEctsUE ? this.regles.resoudreEctsUE(ue, ues) : ue.Ects;
            if (ectsUE !== null && Number.isFinite(ectsUE) && ectsUE > 0) {
                aEctsRenseignes = true;
                total += ectsUE;
                const moy = moyennesUE ? moyennesUE[idx] : ue.Average;
                if (moy !== null && moy >= this.regles.seuilValidation) {
                    acquis += ectsUE;
                }
            }
        });

        return aEctsRenseignes ? {acquis, total} : null;
    }

    private aDetteAnneePrecedente(
        anneeBUT: number,
        competence: number,
        historiqueAnneePrecedente?: ReadonlyMap<number, number | null>
    ): boolean {
        let resultat = false;
        if (anneeBUT === 2 && historiqueAnneePrecedente) {
            const rcuePrec = historiqueAnneePrecedente.get(competence) ?? null;
            if (
                rcuePrec !== null
                && rcuePrec >= this.regles.seuilEliminatoire
                && rcuePrec < this.regles.seuilValidation
            ) {
                resultat = true;
            }
        }
        return resultat;
    }
}
