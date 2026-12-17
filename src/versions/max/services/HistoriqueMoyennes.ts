import {CLES_STOCKAGE, IPreferencesStockage} from "../storage/PreferencesStockage";

/** Statut BUT d'un point chronologique d'évolution */
export type StatutEvolution = "valide" | "passe" | "invalide" | "bloque";

/** Instantané officiel de moyenne et de statut enregistré lors d'une visite du bilan */
export interface SnapshotMoyenne {
    readonly timestampMs: number;
    readonly moyenne: number;
    readonly statut: StatutEvolution;
    readonly source?: "snapshot" | "reconstruit";
    readonly libelle?: string;
}

/** Évaluation datée issue de la vue détaillée (hors notes programmées) */
export interface EvaluationDatee {
    readonly id: string;
    readonly dateTexte: string;
    readonly timestampMs: number;
    readonly noteSur20: number;
    readonly coefficient: number;
    readonly matiere: string;
    readonly libelle: string;
}

/** Point prêt à être tracé dans la timeline d'évolution */
export interface PointTimelineEvolution {
    readonly timestampMs: number;
    readonly dateLabel: string;
    readonly libelle: string;
    readonly moyenne: number;
    readonly statut: StatutEvolution;
    readonly source: "snapshot" | "reconstruit";
    readonly estBloque: boolean;
}

interface EtatHistoriqueSemestre {
    snapshots: SnapshotMoyenne[];
    evaluationsDatees: EvaluationDatee[];
}

const MAX_SNAPSHOTS = 120;
const MAX_EVALUATIONS = 240;

function normaliserSegment(texte: string): string {
    return texte.trim().replace(/\s+/g, " ").toLowerCase();
}

function normaliserIdentifiantStockage(texte: string, repli: string): string {
    const nettoye = normaliserSegment(texte)
        .replace(/[^a-z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return nettoye || repli;
}

function formaterDateCourte(timestampMs: number): string {
    if (!Number.isFinite(timestampMs) || timestampMs <= 0) return "–";
    const d = new Date(timestampMs);
    if (!Number.isFinite(d.getTime())) return "–";
    const jour = String(d.getDate()).padStart(2, "0");
    const mois = String(d.getMonth() + 1).padStart(2, "0");
    return `${jour}/${mois}`;
}

/**
 * Classifie un point numérique selon les seuils BUT standards (Valide ≥ 10, Passe [8, 10[, Invalide < 8).
 */
export function classifierStatutParSeuils(moyenne: number, estBloque: boolean = false): StatutEvolution {
    if (estBloque) return "bloque";
    if (moyenne >= 10) return "valide";
    if (moyenne >= 8) return "passe";
    return "invalide";
}

/**
 * Service métier chargé de mémoriser l'évolution des moyennes officielles
 * (snapshots de visite + évaluations datées de la vue détaillée) et de reconstruire
 * une timeline chronologique sans inclure les notes simulées.
 */
export class HistoriqueMoyennes {
    private readonly preferences: IPreferencesStockage;
    private readonly obtenirNomEtudiant: () => string;

    /**
     * Initialise le service avec un stockage injecté (DIP) et un sélecteur d'identité étudiante.
     */
    constructor(
        preferences: IPreferencesStockage,
        obtenirNomEtudiant: () => string = () => "etudiant"
    ) {
        this.preferences = preferences;
        this.obtenirNomEtudiant = obtenirNomEtudiant;
    }

    /**
     * Enregistre un instantané officiel de la moyenne du semestre en évitant les doublons consécutifs.
     */
    public enregistrerSnapshot(cleSemestre: string, snapshot: SnapshotMoyenne): void {
        if (!Number.isFinite(snapshot.moyenne) || snapshot.timestampMs <= 0) return;

        const etat = this.chargerEtat(cleSemestre);
        const snapshotsTries = [...etat.snapshots].sort((a, b) => a.timestampMs - b.timestampMs);
        const dernier = snapshotsTries[snapshotsTries.length - 1];

        const arrondie = Math.round(snapshot.moyenne * 100) / 100;
        if (
            dernier
            && Math.abs(dernier.moyenne - arrondie) < 0.005
            && dernier.statut === snapshot.statut
        ) {
            return;
        }

        snapshotsTries.push({
            timestampMs: snapshot.timestampMs,
            moyenne: arrondie,
            statut: snapshot.statut,
            source: snapshot.source ?? "snapshot",
            libelle: snapshot.libelle
        });

        this.sauvegarderEtat(cleSemestre, {
            snapshots: snapshotsTries.slice(-MAX_SNAPSHOTS),
            evaluationsDatees: etat.evaluationsDatees
        });
    }

    /**
     * Fusionne les évaluations datées réelles (non programmées) issues de la vue détaillée.
     */
    public enregistrerEvaluationsDatees(cleSemestre: string, evaluations: readonly EvaluationDatee[]): void {
        if (evaluations.length === 0) return;

        const etat = this.chargerEtat(cleSemestre);
        const parId = new Map<string, EvaluationDatee>();
        for (const ev of etat.evaluationsDatees) {
            parId.set(ev.id, ev);
        }

        let modifie = false;
        for (const ev of evaluations) {
            if (
                !ev.id
                || !Number.isFinite(ev.noteSur20)
                || !Number.isFinite(ev.coefficient)
                || ev.coefficient <= 0
                || ev.timestampMs <= 0
            ) {
                continue;
            }
            const existant = parId.get(ev.id);
            if (
                !existant
                || existant.timestampMs !== ev.timestampMs
                || Math.abs(existant.noteSur20 - ev.noteSur20) >= 0.005
                || Math.abs(existant.coefficient - ev.coefficient) >= 0.005
                || existant.libelle !== ev.libelle
            ) {
                parId.set(ev.id, ev);
                modifie = true;
            }
        }

        if (!modifie) return;

        const fusionnees = Array.from(parId.values())
            .sort((a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id))
            .slice(-MAX_EVALUATIONS);

        this.sauvegarderEtat(cleSemestre, {
            snapshots: etat.snapshots,
            evaluationsDatees: fusionnees
        });
    }

    /**
     * Reconstruit la courbe chronologique pour un semestre : privilégie les évaluations
     * datées lorsqu'elles offrent une série plus riche que les seuls snapshots de visite.
     */
    public construireTimeline(
        cleSemestre: string,
        evaluateurStatut?: (moyenne: number, evaluation?: EvaluationDatee) => StatutEvolution
    ): PointTimelineEvolution[] {
        const etat = this.chargerEtat(cleSemestre);

        const pointsSnapshots: PointTimelineEvolution[] = [...etat.snapshots]
            .sort((a, b) => a.timestampMs - b.timestampMs)
            .map((s) => ({
                timestampMs: s.timestampMs,
                dateLabel: formaterDateCourte(s.timestampMs),
                libelle: s.libelle ?? "Relevé du bilan",
                moyenne: Math.round(s.moyenne * 100) / 100,
                statut: s.statut,
                source: s.source ?? "snapshot",
                estBloque: s.statut === "bloque"
            }));

        const evalsTriees = [...etat.evaluationsDatees].sort(
            (a, b) => a.timestampMs - b.timestampMs || a.id.localeCompare(b.id)
        );
        const pointsReconstruits: PointTimelineEvolution[] = [];
        let sommePonderee = 0;
        let sommeCoeffs = 0;

        for (const ev of evalsTriees) {
            sommePonderee += ev.noteSur20 * ev.coefficient;
            sommeCoeffs += ev.coefficient;
            if (sommeCoeffs <= 0) continue;

            const moyenne = Math.round((sommePonderee / sommeCoeffs) * 100) / 100;
            const statut = evaluateurStatut
                ? evaluateurStatut(moyenne, ev)
                : classifierStatutParSeuils(moyenne);

            pointsReconstruits.push({
                timestampMs: ev.timestampMs,
                dateLabel: ev.dateTexte || formaterDateCourte(ev.timestampMs),
                libelle: `${ev.matiere ? `${ev.matiere} · ` : ""}${ev.libelle}`.trim(),
                moyenne,
                statut,
                source: "reconstruit",
                estBloque: statut === "bloque"
            });
        }

        if (
            pointsReconstruits.length >= 2
            && (pointsReconstruits.length > pointsSnapshots.length || pointsSnapshots.length < 2)
        ) {
            return pointsReconstruits;
        }

        if (pointsSnapshots.length > 0) {
            return pointsSnapshots;
        }

        return pointsReconstruits;
    }

    private obtenirCleStockage(cleSemestre: string): string {
        const slugEtudiant = normaliserIdentifiantStockage(this.obtenirNomEtudiant(), "etudiant");
        const slugSemestre = normaliserIdentifiantStockage(cleSemestre, "semestre-courant");
        return `${CLES_STOCKAGE.historiqueMoyennesPrefix}${slugEtudiant}:${slugSemestre}`;
    }

    private chargerEtat(cleSemestre: string): EtatHistoriqueSemestre {
        const brut = this.preferences.lireJson<Partial<EtatHistoriqueSemestre>>(this.obtenirCleStockage(cleSemestre));
        if (!brut || typeof brut !== "object") {
            return {snapshots: [], evaluationsDatees: []};
        }
        const snapshots = Array.isArray(brut.snapshots)
            ? brut.snapshots.filter((s): s is SnapshotMoyenne =>
                Boolean(s)
                && typeof s.timestampMs === "number"
                && typeof s.moyenne === "number"
                && (s.statut === "valide" || s.statut === "passe" || s.statut === "invalide" || s.statut === "bloque")
            )
            : [];
        const evaluationsDatees = Array.isArray(brut.evaluationsDatees)
            ? brut.evaluationsDatees.filter((e): e is EvaluationDatee =>
                Boolean(e)
                && typeof e.id === "string"
                && typeof e.timestampMs === "number"
                && typeof e.noteSur20 === "number"
                && typeof e.coefficient === "number"
            )
            : [];
        return {snapshots, evaluationsDatees};
    }

    private sauvegarderEtat(cleSemestre: string, etat: EtatHistoriqueSemestre): void {
        this.preferences.ecrireJson(this.obtenirCleStockage(cleSemestre), etat);
    }
}
