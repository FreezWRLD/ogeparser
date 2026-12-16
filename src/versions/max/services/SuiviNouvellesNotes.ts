import {CLES_STOCKAGE, IPreferencesStockage} from "../storage/PreferencesStockage";

/**
 * Note suivie pour la détection et la notification des nouvelles évaluations.
 */
export interface EntreeNoteSuivie {
    readonly empreinte: string;
    readonly libelle: string;
    readonly matiere: string;
    readonly noteTexte: string;
    readonly ueIndex?: number;
    readonly linkId?: string;
}

interface EtatNotesVues {
    initialise: boolean;
    empreintes: string[];
    vuesExplicitement: string[];
}

function normaliserSegment(texte: string): string {
    return texte.trim().replace(/\s+/g, " ").toLowerCase();
}

function normaliserIdentifiantStockage(texte: string, repli: string): string {
    const nettoye = normaliserSegment(texte)
        .replace(/[^a-z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");
    return nettoye || repli;
}

/**
 * Construit une empreinte stable pour une note issue du bilan principal.
 */
export function construireEmpreinteBilan(
    ueNom: string,
    nomRessource: string,
    nomSection: string,
    note: number | null,
    coefficient: number
): string {
    const noteStr = note !== null && Number.isFinite(note) ? note.toFixed(2) : "na";
    const coeffStr = Number.isFinite(coefficient) ? coefficient.toFixed(2) : "0.00";
    return [
        "bilan",
        normaliserSegment(ueNom),
        normaliserSegment(nomRessource),
        normaliserSegment(nomSection),
        noteStr,
        coeffStr
    ].join("|");
}

/**
 * Construit une empreinte stable pour une évaluation issue de la vue détaillée.
 */
export function construireEmpreinteDetail(
    matiere: string,
    section: string,
    libelle: string,
    dateTexte: string,
    noteTexte: string
): string {
    return [
        "detail",
        normaliserSegment(matiere),
        normaliserSegment(section),
        normaliserSegment(libelle),
        normaliserSegment(dateTexte),
        normaliserSegment(noteTexte)
    ].join("|");
}

/**
 * Construit une empreinte stable pour un badge "(nouvelle note)" au niveau d'une matière.
 */
export function construireEmpreinteMatiereDetail(matiere: string): string {
    return `detail-matiere|${normaliserSegment(matiere)}`;
}

/**
 * Service métier chargé du suivi persistant des nouvelles notes détectées
 * entre deux visites et du masquage explicite (« Vu » / « Tout marquer comme vu »).
 */
export class SuiviNouvellesNotes {
    private readonly preferences: IPreferencesStockage;
    private readonly obtenirNomEtudiant: () => string;

    /**
     * Initialise le service avec un stockage injecté et un fournisseur d'identité étudiante.
     */
    constructor(
        preferences: IPreferencesStockage,
        obtenirNomEtudiant: () => string = () => "etudiant"
    ) {
        this.preferences = preferences;
        this.obtenirNomEtudiant = obtenirNomEtudiant;
    }

    /**
     * Détecte les notes nouvelles ou encore non marquées comme vues pour un semestre donné.
     * Lors de la première visite (`!initialise`), l'ensemble actuel sert de base de référence
     * afin d'éviter un flot de fausses notifications, tout en conservant les notes signalées
     * comme nouvelles par OGE si l'étudiant ne les a pas encore acquittées.
     */
    public detecterNouvellesNotes(
        cleSemestre: string,
        entrees: readonly EntreeNoteSuivie[],
        empreintesForceesNouvelles?: ReadonlySet<string>
    ): EntreeNoteSuivie[] {
        const etat = this.chargerEtat(cleSemestre);
        const dejaVuesExplicitement = new Set<string>(etat.vuesExplicitement);

        if (!etat.initialise) {
            const base: string[] = [];
            const vus = new Set<string>();
            for (const entree of entrees) {
                if (!vus.has(entree.empreinte)) {
                    vus.add(entree.empreinte);
                    base.push(entree.empreinte);
                }
            }
            this.sauvegarderEtat(cleSemestre, {
                initialise: true,
                empreintes: base,
                vuesExplicitement: etat.vuesExplicitement
            });

            if (!empreintesForceesNouvelles || empreintesForceesNouvelles.size === 0) {
                return [];
            }

            const resultats: EntreeNoteSuivie[] = [];
            const dejaAjoutes = new Set<string>();
            for (const entree of entrees) {
                if (
                    empreintesForceesNouvelles.has(entree.empreinte)
                    && !dejaVuesExplicitement.has(entree.empreinte)
                    && !dejaAjoutes.has(entree.empreinte)
                ) {
                    dejaAjoutes.add(entree.empreinte);
                    resultats.push(entree);
                }
            }
            return resultats;
        }

        const empreintesConnues = new Set<string>(etat.empreintes);
        const nouvelles: EntreeNoteSuivie[] = [];
        const dejaAjoutes = new Set<string>();

        for (const entree of entrees) {
            if (dejaAjoutes.has(entree.empreinte) || dejaVuesExplicitement.has(entree.empreinte)) {
                continue;
            }
            const estNouvelleLocale = !empreintesConnues.has(entree.empreinte);
            const estForceeNative = empreintesForceesNouvelles?.has(entree.empreinte) ?? false;
            if (estNouvelleLocale || estForceeNative) {
                dejaAjoutes.add(entree.empreinte);
                nouvelles.push(entree);
            }
        }

        return nouvelles;
    }

    /**
     * Marque une note individuelle comme vue pour ne plus la notifier ni afficher son badge.
     */
    public marquerVue(cleSemestre: string, empreinte: string): void {
        if (!empreinte) return;
        this.marquerToutesVues(cleSemestre, [empreinte]);
    }

    /**
     * Marque un lot d'empreintes comme vues en une seule écriture persistante.
     */
    public marquerToutesVues(cleSemestre: string, empreintes: readonly string[]): void {
        if (empreintes.length === 0) return;

        const etat = this.chargerEtat(cleSemestre);
        const setConnues = new Set<string>(etat.empreintes);
        const setVues = new Set<string>(etat.vuesExplicitement);

        for (const empreinte of empreintes) {
            if (!empreinte) continue;
            setConnues.add(empreinte);
            setVues.add(empreinte);
        }

        this.sauvegarderEtat(cleSemestre, {
            initialise: true,
            empreintes: Array.from(setConnues),
            vuesExplicitement: Array.from(setVues)
        });
    }

    /**
     * Indique si une empreinte a été acquittée explicitement par l'utilisateur via « Vu ».
     */
    public estMarqueeVueExplicitement(cleSemestre: string, empreinte: string): boolean {
        if (!empreinte) return false;
        const etat = this.chargerEtat(cleSemestre);
        return etat.vuesExplicitement.includes(empreinte);
    }

    private obtenirCleStockage(cleSemestre: string): string {
        const slugEtudiant = normaliserIdentifiantStockage(this.obtenirNomEtudiant(), "etudiant");
        const slugSemestre = normaliserIdentifiantStockage(cleSemestre, "semestre-courant");
        return `${CLES_STOCKAGE.notesVuesPrefix}${slugEtudiant}:${slugSemestre}`;
    }

    private chargerEtat(cleSemestre: string): EtatNotesVues {
        const brut = this.preferences.lireJson<Partial<EtatNotesVues>>(this.obtenirCleStockage(cleSemestre));
        if (!brut || typeof brut !== "object") {
            return {initialise: false, empreintes: [], vuesExplicitement: []};
        }
        return {
            initialise: brut.initialise === true,
            empreintes: Array.isArray(brut.empreintes)
                ? brut.empreintes.filter((v): v is string => typeof v === "string")
                : [],
            vuesExplicitement: Array.isArray(brut.vuesExplicitement)
                ? brut.vuesExplicitement.filter((v): v is string => typeof v === "string")
                : []
        };
    }

    private sauvegarderEtat(cleSemestre: string, etat: EtatNotesVues): void {
        this.preferences.ecrireJson(this.obtenirCleStockage(cleSemestre), etat);
    }
}
