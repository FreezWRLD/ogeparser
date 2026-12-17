import {CLES_STOCKAGE, IPreferencesStockage} from "../storage/PreferencesStockage";
import {StoredSemester} from "./ParseurBilanHtml";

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
    readonly ues?: readonly string[];
    readonly estModifiee?: boolean;
    readonly clesAcquittement?: readonly string[];
    readonly cleMatiere?: string;
}

/** Nouvelle note (ou modification de note) détectée par comparaison de semestres. */
export interface NouvelleNoteDetectee {
    readonly cle: string;
    readonly empreinte: string;
    readonly ueCode: string;
    readonly ueIndex: number;
    readonly cleMatiere: string;
    readonly ressourceNom: string;
    readonly sectionNom: string;
    readonly note: number;
    readonly coefficient: number;
    readonly estModifiee: boolean;
    readonly ancienneNote: number | null;
    readonly detecteeLe: number;
}

/** Représentation regroupée d'une nouvelle note partagée entre plusieurs UE. */
export interface NouvelleNoteRegroupee {
    readonly cleMatiere: string;
    readonly ressourceNom: string;
    readonly sectionNom: string;
    readonly note: number;
    readonly coefficient: number;
    readonly estModifiee: boolean;
    readonly ancienneNote: number | null;
    readonly detecteeLe: number;
    readonly ues: readonly string[];
    readonly premierUeIndex: number;
    readonly cles: readonly string[];
    readonly empreintes: readonly string[];
}

interface EtatNotesVues {
    initialise: boolean;
    empreintes: string[];
    vuesExplicitement: string[];
    nouvellesActives?: NouvelleNoteDetectee[];
    arbreInitialise?: boolean;
    compteursArbre?: Record<string, number>;
    matieresDetecteesArbre?: Record<string, number>;
}

const DUREE_FRAICHEUR_DEFAUT_MS = 72 * 3600 * 1000;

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
 * Normalise un intitulé de matière/ressource/SAÉ pour relier de façon canonique
 * le bilan principal (ex. `R3.18 - PPP (10.0)`) et l'arbre « Par matière » (ex. `R3-18 PPP`).
 */
export function normaliserCleMatiere(nom: string): string {
    const sansCoeffFinal = (nom ?? "").replace(/\(\s*\d+(?:[.,]\d+)?\s*\)\s*$/g, "");
    const sansAccents = sansCoeffFinal
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    if (!sansAccents) {
        return "";
    }

    const matchRes = sansAccents.match(/\br\s*0*(\d+)\s*[.\-_]\s*0*(\d+)\b/);
    if (matchRes) {
        const sem = parseInt(matchRes[1], 10);
        const num = String(parseInt(matchRes[2], 10)).padStart(2, "0");
        return `r${sem}.${num}`;
    }

    const matchSae = sansAccents.match(/\b(?:sae|s)\s*0*(\d+)\s*[.\-_]\s*(?:[a-z]+\s*[.\-_]\s*)?0*(\d+)\b/);
    if (matchSae) {
        const sem = parseInt(matchSae[1], 10);
        const num = String(parseInt(matchSae[2], 10)).padStart(2, "0");
        return `sae${sem}.${num}`;
    }

    return sansAccents.replace(/[^a-z0-9]+/g, " ").trim();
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

function nettoyerTitreRessource(nom: string): string {
    return (nom ?? "")
        .replace(/\(\s*\d+(?:[.,]\d+)?\s*\)\s*$/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

interface EntreeIndexSemestre {
    readonly ueCode: string;
    readonly ueIndex: number;
    readonly cleMatiere: string;
    readonly ressourceNom: string;
    readonly sectionNom: string;
    readonly grade: number;
    readonly coefficient: number;
    readonly empreinte: string;
}

function indexerSemestre(semestre: StoredSemester): Map<string, EntreeIndexSemestre> {
    const index = new Map<string, EntreeIndexSemestre>();
    const occurrencesEmpreinte = new Map<string, number>();

    semestre.ues.forEach((ue, ueIndex) => {
        const ueNom = ue.name || `UE ${ueIndex + 1}`;
        ue.resources.forEach((res) => {
            const cleMatiere = normaliserCleMatiere(res.name) || normaliserSegment(res.name);
            const ressourceNom = nettoyerTitreRessource(res.name) || res.name;
            res.sections.forEach((sec) => {
                sec.notes.forEach((noteItem, noteIndex) => {
                    if (!Number.isFinite(noteItem.grade)) return;
                    const baseEmp = construireEmpreinteBilan(
                        ueNom,
                        res.name,
                        sec.name,
                        noteItem.grade,
                        noteItem.coefficient
                    );
                    const occ = (occurrencesEmpreinte.get(baseEmp) ?? 0) + 1;
                    occurrencesEmpreinte.set(baseEmp, occ);
                    const empreinte = occ === 1 ? baseEmp : `${baseEmp}#${occ}`;
                    const cle = [
                        normaliserSegment(ue.code || `ue${ueIndex + 1}`),
                        cleMatiere,
                        normaliserSegment(sec.name),
                        noteIndex
                    ].join("|");

                    index.set(cle, {
                        ueCode: ue.code || `UE${ueIndex + 1}`,
                        ueIndex,
                        cleMatiere,
                        ressourceNom,
                        sectionNom: sec.name,
                        grade: noteItem.grade,
                        coefficient: noteItem.coefficient,
                        empreinte
                    });
                });
            });
        });
    });

    return index;
}

/**
 * Compare deux instantanés d'un même semestre pour détecter les notes ajoutées ou modifiées.
 * Logique d'indexation et de différenciation inspirée d'Halo pour OGE (`HaloEngine.diffNotes`).
 */
export function comparerSemestres(
    precedent: StoredSemester | null | undefined,
    courant: StoredSemester,
    maintenantMs: number = Date.now()
): NouvelleNoteDetectee[] {
    if (!precedent || precedent.ues.length === 0 || courant.ues.length === 0) {
        return [];
    }

    const indexPrecedent = indexerSemestre(precedent);
    const indexCourant = indexerSemestre(courant);
    const detectees: NouvelleNoteDetectee[] = [];

    indexCourant.forEach((cur, cle) => {
        const old = indexPrecedent.get(cle);
        if (!old || Math.abs(old.grade - cur.grade) >= 0.005) {
            detectees.push({
                cle,
                empreinte: cur.empreinte,
                ueCode: cur.ueCode,
                ueIndex: cur.ueIndex,
                cleMatiere: cur.cleMatiere,
                ressourceNom: cur.ressourceNom,
                sectionNom: cur.sectionNom,
                note: cur.grade,
                coefficient: cur.coefficient,
                estModifiee: Boolean(old),
                ancienneNote: old ? old.grade : null,
                detecteeLe: maintenantMs
            });
        }
    });

    return detectees;
}

/**
 * Regroupe les nouvelles notes identiques partagées entre plusieurs UE d'un semestre
 * (logique inspirée de `HaloEngine.groupFresh`).
 */
export function regrouperNouvellesNotes(
    notes: readonly NouvelleNoteDetectee[],
    indexParUeCode?: ReadonlyMap<string, number>
): NouvelleNoteRegroupee[] {
    const groupes = new Map<string, {
        cleMatiere: string;
        ressourceNom: string;
        sectionNom: string;
        note: number;
        coefficient: number;
        estModifiee: boolean;
        ancienneNote: number | null;
        detecteeLe: number;
        ues: string[];
        premierUeIndex: number;
        cles: string[];
        empreintes: string[];
    }>();

    for (const n of notes) {
        const cleGroupe = [
            n.cleMatiere,
            normaliserSegment(n.sectionNom),
            n.note.toFixed(2),
            n.estModifiee ? "1" : "0"
        ].join("|");

        const ueIdx = indexParUeCode?.get(n.ueCode) ?? n.ueIndex;
        let groupe = groupes.get(cleGroupe);
        if (!groupe) {
            groupe = {
                cleMatiere: n.cleMatiere,
                ressourceNom: n.ressourceNom,
                sectionNom: n.sectionNom,
                note: n.note,
                coefficient: n.coefficient,
                estModifiee: n.estModifiee,
                ancienneNote: n.ancienneNote,
                detecteeLe: n.detecteeLe,
                ues: [],
                premierUeIndex: ueIdx,
                cles: [],
                empreintes: []
            };
            groupes.set(cleGroupe, groupe);
        }

        if (n.ueCode && !groupe.ues.includes(n.ueCode)) {
            groupe.ues.push(n.ueCode);
        }
        if (n.cle && !groupe.cles.includes(n.cle)) {
            groupe.cles.push(n.cle);
        }
        if (n.empreinte && !groupe.empreintes.includes(n.empreinte)) {
            groupe.empreintes.push(n.empreinte);
        }
        if (n.detecteeLe > groupe.detecteeLe) {
            groupe.detecteeLe = n.detecteeLe;
        }
    }

    return Array.from(groupes.values());
}

/**
 * Service métier chargé du suivi persistant des nouvelles notes détectées
 * entre deux visites et du masquage explicite (« Vu » / « Tout marquer comme vu »).
 * Fait le pont entre la vue Bilan, la synchronisation en arrière-plan (`SemesterStore`)
 * et la vue détaillée « Par matière » (`DetailsPageView`).
 */
export class SuiviNouvellesNotes {
    private readonly preferences: IPreferencesStockage;
    private readonly obtenirNomEtudiant: () => string;
    private readonly dureeFraicheurMs: number;
    private readonly maintenant: () => number;

    /**
     * Initialise le service avec un stockage injecté, un fournisseur d'identité étudiante
     * et une fenêtre de fraîcheur configurable (72 h par défaut).
     */
    constructor(
        preferences: IPreferencesStockage,
        obtenirNomEtudiant: () => string = () => "etudiant",
        dureeFraicheurMs: number = DUREE_FRAICHEUR_DEFAUT_MS,
        maintenant: () => number = () => Date.now()
    ) {
        this.preferences = preferences;
        this.obtenirNomEtudiant = obtenirNomEtudiant;
        this.dureeFraicheurMs = dureeFraicheurMs;
        this.maintenant = maintenant;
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
                ...etat,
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
     * Compare un semestre nouvellement ingéré avec sa version précédente en cache
     * et mémorise les nouvelles notes (et modifications) dans le registre partagé.
     */
    public enregistrerComparaisonSemestres(
        cleSemestre: string,
        precedent: StoredSemester | null | undefined,
        courant: StoredSemester
    ): NouvelleNoteDetectee[] {
        const now = this.maintenant();
        const diff = comparerSemestres(precedent, courant, now);
        const etat = this.chargerEtat(cleSemestre);
        const activesExistantes = (etat.nouvellesActives ?? []).filter(
            (x) => (now - x.detecteeLe) < this.dureeFraicheurMs
        );

        if (diff.length === 0) {
            if (activesExistantes.length !== (etat.nouvellesActives ?? []).length) {
                this.sauvegarderEtat(cleSemestre, {
                    ...etat,
                    nouvellesActives: activesExistantes
                });
            }
            return activesExistantes;
        }

        const clesModifieesOuNouvelles = new Set(diff.map((d) => d.cle));
        const vuesFiltrees = etat.vuesExplicitement.filter((v) => !clesModifieesOuNouvelles.has(v));
        const vuesSet = new Set(vuesFiltrees);

        const fusion = activesExistantes.filter((x) => !clesModifieesOuNouvelles.has(x.cle));
        for (const item of diff) {
            if (!vuesSet.has(item.empreinte) && !vuesSet.has(item.cle)) {
                fusion.push(item);
            }
        }

        this.sauvegarderEtat(cleSemestre, {
            ...etat,
            vuesExplicitement: vuesFiltrees,
            nouvellesActives: fusion
        });

        return fusion;
    }

    /**
     * Retourne les nouvelles notes actives (non expirées et non acquittées) d'un semestre.
     */
    public obtenirNouvellesNotesActives(cleSemestre: string): NouvelleNoteDetectee[] {
        const now = this.maintenant();
        const etat = this.chargerEtat(cleSemestre);
        const vues = new Set<string>(etat.vuesExplicitement);
        return (etat.nouvellesActives ?? []).filter(
            (x) => (now - x.detecteeLe) < this.dureeFraicheurMs
                && !vues.has(x.cle)
                && !vues.has(x.empreinte)
        );
    }

    /**
     * Sur « Par matière » (`detailsEtu.xhtml`), compare les compteurs `(N notes)` de chaque feuille
     * de l'arbre par rapport à la visite précédente afin de détecter immédiatement les nouvelles
     * notes par matière sans nécessiter aucun clic sur les feuilles.
     */
    public synchroniserCompteursArbreDetails(
        cleSemestre: string,
        feuilles: ReadonlyArray<{readonly nom: string; readonly noteCount: number}>
    ): Set<string> {
        const now = this.maintenant();
        const etat = this.chargerEtat(cleSemestre);
        const detectees: Record<string, number> = {};

        Object.entries(etat.matieresDetecteesArbre ?? {}).forEach(([cleMat, ts]) => {
            if (typeof ts === "number" && (now - ts) < this.dureeFraicheurMs) {
                detectees[cleMat] = ts;
            }
        });

        if (feuilles.length === 0) {
            return new Set(Object.keys(detectees));
        }

        const prevCompteurs: Record<string, number> = {...(etat.compteursArbre ?? {})};
        const courants: Record<string, number> = {};
        for (const f of feuilles) {
            const cleMat = normaliserCleMatiere(f.nom);
            if (!cleMat) continue;
            courants[cleMat] = Math.max(courants[cleMat] ?? 0, f.noteCount);
        }

        const nouveauxCompteurs: Record<string, number> = {...prevCompteurs};
        for (const [cleMat, count] of Object.entries(courants)) {
            if (etat.arbreInitialise && count > (prevCompteurs[cleMat] ?? 0)) {
                detectees[cleMat] = now;
            }
            nouveauxCompteurs[cleMat] = count;
        }

        this.sauvegarderEtat(cleSemestre, {
            ...etat,
            arbreInitialise: true,
            compteursArbre: nouveauxCompteurs,
            matieresDetecteesArbre: detectees
        });

        return new Set(Object.keys(detectees));
    }

    /**
     * Retourne l'ensemble des clés canoniques de matières possédant au moins une nouvelle note
     * non acquittée (issues de la comparaison bilan/cache et de l'arbre « Par matière »).
     */
    public obtenirMatieresAvecNouvellesNotes(cleSemestre: string): Set<string> {
        const now = this.maintenant();
        const matieres = new Set<string>();

        for (const n of this.obtenirNouvellesNotesActives(cleSemestre)) {
            if (n.cleMatiere) {
                matieres.add(n.cleMatiere);
            }
        }

        const etat = this.chargerEtat(cleSemestre);
        Object.entries(etat.matieresDetecteesArbre ?? {}).forEach(([cleMat, ts]) => {
            if (typeof ts === "number" && (now - ts) < this.dureeFraicheurMs) {
                matieres.add(cleMat);
            }
        });

        return matieres;
    }

    /**
     * Acquitte un lot de clés ou d'empreintes issues des nouvelles notes actives.
     */
    public marquerNotesActivesVues(cleSemestre: string, clesOuEmpreintes: readonly string[]): void {
        if (clesOuEmpreintes.length === 0) return;

        const cibles = new Set(clesOuEmpreintes.filter(Boolean));
        if (cibles.size === 0) return;

        const etat = this.chargerEtat(cleSemestre);
        const vues = new Set<string>(etat.vuesExplicitement);
        const matieresImpactees = new Set<string>();
        const activesRestantes: NouvelleNoteDetectee[] = [];

        for (const n of etat.nouvellesActives ?? []) {
            if (cibles.has(n.cle) || cibles.has(n.empreinte)) {
                vues.add(n.cle);
                vues.add(n.empreinte);
                if (n.cleMatiere) matieresImpactees.add(n.cleMatiere);
            } else {
                activesRestantes.push(n);
            }
        }

        for (const c of cibles) {
            vues.add(c);
        }

        const matieresArbre = {...(etat.matieresDetecteesArbre ?? {})};
        for (const cleMat of matieresImpactees) {
            const encoreActive = activesRestantes.some((x) => x.cleMatiere === cleMat);
            if (!encoreActive) {
                delete matieresArbre[cleMat];
            }
        }

        this.sauvegarderEtat(cleSemestre, {
            ...etat,
            initialise: true,
            vuesExplicitement: Array.from(vues),
            nouvellesActives: activesRestantes,
            matieresDetecteesArbre: matieresArbre
        });
    }

    /**
     * Marque une matière entière comme vue entre Bilan et Par matière.
     */
    public marquerMatiereVue(cleSemestre: string, nomMatiere: string): void {
        if (!nomMatiere) return;
        const cleMat = normaliserCleMatiere(nomMatiere);
        const empMat = construireEmpreinteMatiereDetail(nomMatiere);

        const etat = this.chargerEtat(cleSemestre);
        const vues = new Set<string>(etat.vuesExplicitement);
        vues.add(empMat);

        const activesRestantes: NouvelleNoteDetectee[] = [];
        for (const n of etat.nouvellesActives ?? []) {
            if (cleMat && n.cleMatiere === cleMat) {
                vues.add(n.cle);
                vues.add(n.empreinte);
            } else {
                activesRestantes.push(n);
            }
        }

        const matieresArbre = {...(etat.matieresDetecteesArbre ?? {})};
        if (cleMat) {
            delete matieresArbre[cleMat];
        }

        this.sauvegarderEtat(cleSemestre, {
            ...etat,
            initialise: true,
            vuesExplicitement: Array.from(vues),
            nouvellesActives: activesRestantes,
            matieresDetecteesArbre: matieresArbre
        });
    }

    /**
     * Acquitte toutes les nouvelles notes actives et détections d'arbre d'un semestre.
     */
    public marquerSemestreToutVu(cleSemestre: string, empreintesSupplementaires: readonly string[] = []): void {
        const etat = this.chargerEtat(cleSemestre);
        const setConnues = new Set<string>(etat.empreintes);
        const setVues = new Set<string>(etat.vuesExplicitement);

        for (const n of etat.nouvellesActives ?? []) {
            setConnues.add(n.empreinte);
            setVues.add(n.cle);
            setVues.add(n.empreinte);
        }
        for (const emp of empreintesSupplementaires) {
            if (!emp) continue;
            setConnues.add(emp);
            setVues.add(emp);
        }

        this.sauvegarderEtat(cleSemestre, {
            ...etat,
            initialise: true,
            empreintes: Array.from(setConnues),
            vuesExplicitement: Array.from(setVues),
            nouvellesActives: [],
            matieresDetecteesArbre: {}
        });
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
            ...etat,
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

        const nouvellesActives = Array.isArray(brut.nouvellesActives)
            ? brut.nouvellesActives.filter((n): n is NouvelleNoteDetectee =>
                Boolean(n)
                && typeof n.cle === "string"
                && typeof n.empreinte === "string"
                && typeof n.note === "number"
                && typeof n.detecteeLe === "number"
            )
            : undefined;

        const compteursArbre: Record<string, number> = {};
        if (brut.compteursArbre && typeof brut.compteursArbre === "object") {
            Object.entries(brut.compteursArbre).forEach(([k, v]) => {
                if (typeof v === "number" && Number.isFinite(v)) {
                    compteursArbre[k] = v;
                }
            });
        }

        const matieresDetecteesArbre: Record<string, number> = {};
        if (brut.matieresDetecteesArbre && typeof brut.matieresDetecteesArbre === "object") {
            Object.entries(brut.matieresDetecteesArbre).forEach(([k, v]) => {
                if (typeof v === "number" && Number.isFinite(v)) {
                    matieresDetecteesArbre[k] = v;
                }
            });
        }

        return {
            initialise: brut.initialise === true,
            empreintes: Array.isArray(brut.empreintes)
                ? brut.empreintes.filter((v): v is string => typeof v === "string")
                : [],
            vuesExplicitement: Array.isArray(brut.vuesExplicitement)
                ? brut.vuesExplicitement.filter((v): v is string => typeof v === "string")
                : [],
            nouvellesActives,
            arbreInitialise: brut.arbreInitialise === true,
            compteursArbre,
            matieresDetecteesArbre
        };
    }

    private sauvegarderEtat(cleSemestre: string, etat: EtatNotesVues): void {
        this.preferences.ecrireJson(this.obtenirCleStockage(cleSemestre), etat);
    }
}
