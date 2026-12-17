import {describe, it} from "node:test";
import assert from "node:assert/strict";
import {
    comparerSemestres,
    construireEmpreinteBilan,
    construireEmpreinteDetail,
    construireEmpreinteMatiereDetail,
    EntreeNoteSuivie,
    normaliserCleMatiere,
    regrouperNouvellesNotes,
    SuiviNouvellesNotes
} from "../../src/versions/max/services/SuiviNouvellesNotes";
import {StoredSemester, StoredUE} from "../../src/versions/max/services/ParseurBilanHtml";
import {IPreferencesStockage} from "../../src/versions/max/storage/PreferencesStockage";

class StockageMemoire implements IPreferencesStockage {
    private readonly donnees = new Map<string, string>();
    private readonly session = new Map<string, string>();

    public lireTexte(cle: string): string | null {
        return this.donnees.get(cle) ?? null;
    }

    public ecrireTexte(cle: string, valeur: string): void {
        this.donnees.set(cle, valeur);
    }

    public lireJson<T>(cle: string): T | null {
        const brut = this.donnees.get(cle);
        if (!brut) return null;
        return JSON.parse(brut) as T;
    }

    public ecrireJson(cle: string, valeur: unknown): void {
        this.donnees.set(cle, JSON.stringify(valeur));
    }

    public lireSession(cle: string): string | null {
        return this.session.get(cle) ?? null;
    }

    public ecrireSession(cle: string, valeur: string): void {
        this.session.set(cle, valeur);
    }
}

describe("SuiviNouvellesNotes", () => {
    it("enregistre la base initiale sans générer de fausses notifications lors de la première visite", () => {
        const stockage = new StockageMemoire();
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin");
        const emp1 = construireEmpreinteBilan("UE1.1", "R1.01", "DS 1", 14.5, 2);
        const emp2 = construireEmpreinteBilan("UE1.2", "R1.02", "TP 1", 16, 1);

        const entrees: EntreeNoteSuivie[] = [
            {empreinte: emp1, libelle: "R1.01 · DS 1", matiere: "UE1.1 · R1.01", noteTexte: "14.50/20", ueIndex: 0},
            {empreinte: emp2, libelle: "R1.02 · TP 1", matiere: "UE1.2 · R1.02", noteTexte: "16.00/20", ueIndex: 1}
        ];

        const initial = service.detecterNouvellesNotes("bilan:Semestre 1", entrees);
        assert.equal(initial.length, 0);

        const deuxiemeVisiteSansChangement = service.detecterNouvellesNotes("bilan:Semestre 1", entrees);
        assert.equal(deuxiemeVisiteSansChangement.length, 0);
    });

    it("détecte une nouvelle note ajoutée après la visite initiale et la conserve jusqu'au marquage Vu", () => {
        const stockage = new StockageMemoire();
        const service1 = new SuiviNouvellesNotes(stockage, () => "Alice Martin");

        const emp1 = construireEmpreinteBilan("UE1.1", "R1.01", "DS 1", 14.5, 2);
        const note1: EntreeNoteSuivie = {
            empreinte: emp1,
            libelle: "R1.01 · DS 1",
            matiere: "UE1.1 · R1.01",
            noteTexte: "14.50/20",
            ueIndex: 0
        };
        assert.equal(service1.detecterNouvellesNotes("bilan:Semestre 1", [note1]).length, 0);

        const empNouvelle = construireEmpreinteBilan("UE1.1", "R1.03", "QCM 1", 17.25, 1);
        const noteNouvelle: EntreeNoteSuivie = {
            empreinte: empNouvelle,
            libelle: "R1.03 · QCM 1",
            matiere: "UE1.1 · R1.03",
            noteTexte: "17.25/20",
            ueIndex: 0
        };

        const detectees = service1.detecterNouvellesNotes("bilan:Semestre 1", [note1, noteNouvelle]);
        assert.equal(detectees.length, 1);
        assert.equal(detectees[0].empreinte, empNouvelle);

        // Nouvelle instance partageant le même stockage : la notification reste visible avant « Vu »
        const service2 = new SuiviNouvellesNotes(stockage, () => "Alice Martin");
        assert.equal(service2.detecterNouvellesNotes("bilan:Semestre 1", [note1, noteNouvelle]).length, 1);

        service2.marquerVue("bilan:Semestre 1", empNouvelle);
        assert.equal(service2.detecterNouvellesNotes("bilan:Semestre 1", [note1, noteNouvelle]).length, 0);
        assert.equal(service2.estMarqueeVueExplicitement("bilan:Semestre 1", empNouvelle), true);
    });

    it("permet de tout marquer comme vu et supprime les badges natifs OGE après acquittement", () => {
        const stockage = new StockageMemoire();
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin");

        const empEval = construireEmpreinteDetail("R3.01 Dev Web", "TP", "TP 2", "12/12/2026", "15.00");
        const empEval2 = construireEmpreinteDetail("R3.02 BD", "Contrôles", "DS Final", "14/12/2026", "13.50");
        const empMatiere = construireEmpreinteMatiereDetail("R3.01 Dev Web");

        const entrees: EntreeNoteSuivie[] = [
            {empreinte: empEval, libelle: "TP 2", matiere: "R3.01 Dev Web", noteTexte: "15.00/20"},
            {empreinte: empEval2, libelle: "DS Final", matiere: "R3.02 BD", noteTexte: "13.50/20"}
        ];
        const forceesNatives = new Set([empEval, empEval2]);

        // Même dès la première visite, les badges natifs OGE remontent tant que non marqués « Vu »
        const premierPassage = service.detecterNouvellesNotes("details-panel:S3", entrees, forceesNatives);
        assert.equal(premierPassage.length, 2);

        service.marquerToutesVues("details-panel:S3", [empEval, empEval2]);
        service.marquerVue("details-matieres:S3", empMatiere);

        // Même si OGE renvoie encore les drapeaux natifs, ils ne réapparaissent plus
        const apresMarquage = new SuiviNouvellesNotes(stockage, () => "Alice Martin")
            .detecterNouvellesNotes("details-panel:S3", entrees, forceesNatives);
        assert.equal(apresMarquage.length, 0);
        assert.equal(service.estMarqueeVueExplicitement("details-matieres:S3", empMatiere), true);
    });

    it("distingue deux notes identiques dans la même section via suffixe d'occurrence", () => {
        const stockage = new StockageMemoire();
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin");

        const baseEmp = construireEmpreinteBilan("UE1.1", "R1.01", "TP", 14.0, 1);
        const note1: EntreeNoteSuivie = {
            empreinte: baseEmp,
            libelle: "R1.01 · TP",
            matiere: "UE1.1 · R1.01",
            noteTexte: "14.00/20",
            ueIndex: 0
        };
        assert.equal(service.detecterNouvellesNotes("bilan:Semestre 1", [note1]).length, 0);

        const note2: EntreeNoteSuivie = {
            empreinte: `${baseEmp}#2`,
            libelle: "R1.01 · TP",
            matiere: "UE1.1 · R1.01",
            noteTexte: "14.00/20",
            ueIndex: 0
        };
        const detectees = service.detecterNouvellesNotes("bilan:Semestre 1", [note1, note2]);
        assert.equal(detectees.length, 1);
        assert.equal(detectees[0].empreinte, `${baseEmp}#2`);

        service.marquerVue("bilan:Semestre 1", `${baseEmp}#2`);
        assert.equal(service.detecterNouvellesNotes("bilan:Semestre 1", [note1, note2]).length, 0);
    });

    function creerSemestrePourDiff(ues: StoredUE[]): StoredSemester {
        return {
            key: "Semestre 3",
            semester: 3,
            year: "2026-2027",
            state: "ongoing",
            juryDate: null,
            ues,
            average: 14,
            promo: 12,
            validated: ues.length,
            total: ues.length,
            notesCount: ues.reduce(
                (acc, u) => acc + u.resources.reduce(
                    (ra, r) => ra + r.sections.reduce((sa, s) => sa + s.notes.length, 0),
                    0
                ),
                0
            ),
            fetchedAt: "2026-12-17T10:00:00.000Z"
        };
    }

    function creerUEAvecRessource(
        code: string,
        comp: number,
        ressourceNom: string,
        sectionNom: string,
        notes: Array<{grade: number; coefficient: number}>
    ): StoredUE {
        return {
            code,
            sem: 3,
            comp,
            name: `${code} Compétence ${comp}`,
            short: `C${comp}`,
            coef: 1,
            poleCCCoeff: 60,
            poleSAECoeff: 40,
            saeIndex: -1,
            value: 14,
            promo: 12,
            resources: [
                {
                    name: ressourceNom,
                    coef: 10,
                    isSae: false,
                    sections: [{name: sectionNom, coef: 1, notes}]
                }
            ]
        };
    }

    it("normaliserCleMatiere relie le libellé bilan avec coefficient et le titre Par matière", () => {
        assert.equal(normaliserCleMatiere("R3.18 - PPP (10.0)"), "r3.18");
        assert.equal(normaliserCleMatiere("R3-18 Projet Personnel et Professionnel"), "r3.18");
        assert.equal(normaliserCleMatiere("R3.01 Dev Web (25)"), "r3.01");
        assert.equal(normaliserCleMatiere("R3-01 Développement web"), "r3.01");
        assert.equal(normaliserCleMatiere("S3.01 Création d'application (40)"), "sae3.01");
        assert.equal(normaliserCleMatiere("S3-01 Application"), "sae3.01");
        assert.equal(normaliserCleMatiere("SAÉ 3.01 Application"), "sae3.01");
        assert.equal(normaliserCleMatiere("Anglais technique (5.0)"), "anglais technique");
    });

    it("comparerSemestres détecte les notes ajoutées et modifiées puis regroupe les UE partagées", () => {
        const precedent = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS 1", [{grade: 12.5, coefficient: 2}]),
            creerUEAvecRessource("UE3.2", 2, "R3.01 Dev Web (15)", "DS 1", [{grade: 12.5, coefficient: 2}])
        ]);
        const courant = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS 1", [
                {grade: 14.0, coefficient: 2},
                {grade: 17.5, coefficient: 1}
            ]),
            creerUEAvecRessource("UE3.2", 2, "R3.01 Dev Web (15)", "DS 1", [
                {grade: 14.0, coefficient: 2},
                {grade: 17.5, coefficient: 1}
            ])
        ]);

        assert.deepEqual(comparerSemestres(undefined, precedent, 1_000_000), []);
        const diff = comparerSemestres(precedent, courant, 1_000_000);
        assert.equal(diff.length, 4);

        const modifiees = diff.filter((d) => d.estModifiee);
        const ajoutees = diff.filter((d) => !d.estModifiee);
        assert.equal(modifiees.length, 2);
        assert.equal(modifiees[0].ancienneNote, 12.5);
        assert.equal(modifiees[0].note, 14.0);
        assert.equal(ajoutees.length, 2);
        assert.equal(ajoutees[0].note, 17.5);

        const regroupees = regrouperNouvellesNotes(diff, new Map([["UE3.1", 0], ["UE3.2", 1]]));
        assert.equal(regroupees.length, 2);
        assert.deepEqual(regroupees[0].ues, ["UE3.1", "UE3.2"]);
        assert.equal(regroupees[0].cles.length, 2);
    });

    it("signale une nouvelle note dans Par matière avant même de cliquer sur la matière et synchronise Vu avec Bilan", () => {
        const stockage = new StockageMemoire();
        let nowMs = 1_000_000;
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin", undefined, () => nowMs);

        const sem1 = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS", [{grade: 13.0, coefficient: 1}]),
            creerUEAvecRessource("UE3.2", 2, "R3.02 BD (10)", "TP", [{grade: 11.0, coefficient: 1}])
        ]);
        const sem2 = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS", [
                {grade: 13.0, coefficient: 1},
                {grade: 18.0, coefficient: 2}
            ]),
            creerUEAvecRessource("UE3.2", 2, "R3.02 BD (10)", "TP", [
                {grade: 11.0, coefficient: 1},
                {grade: 15.0, coefficient: 1}
            ])
        ]);

        // Première ingestion : base de référence sans notification
        assert.equal(service.enregistrerComparaisonSemestres("Semestre 3", undefined, sem1).length, 0);
        // Nouvelle note détectée lors d'une synchro bilan
        const actives = service.enregistrerComparaisonSemestres("Semestre 3", sem1, sem2);
        assert.equal(actives.length, 2);

        // Sur Par matière, même sans avoir cliqué sur aucune feuille ni changement de compteur DOM
        const matieresSignalees = service.obtenirMatieresAvecNouvellesNotes("Semestre 3");
        assert.equal(matieresSignalees.has(normaliserCleMatiere("R3-01 Développement web")), true);
        assert.equal(matieresSignalees.has(normaliserCleMatiere("R3-02 Bases de données")), true);

        // Acquitter R3.01 depuis Par matière efface aussi R3.01 côté Bilan tout en conservant R3.02
        service.marquerMatiereVue("Semestre 3", "R3-01 Développement web");
        assert.equal(service.obtenirNouvellesNotesActives("Semestre 3").length, 1);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), false);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.02"), true);

        // Acquitter la dernière note depuis Bilan via sa clé efface aussi côté Par matière
        const cleRestante = service.obtenirNouvellesNotesActives("Semestre 3")[0].cle;
        service.marquerNotesActivesVues("Semestre 3", [cleRestante]);
        assert.equal(service.obtenirNouvellesNotesActives("Semestre 3").length, 0);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").size, 0);
    });

    it("détecte les hausses de compteurs de l'arbre Par matière avant clic et expire au-delà de 72 h", () => {
        const stockage = new StockageMemoire();
        let nowMs = 10_000;
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin", undefined, () => nowMs);

        // Première visite sur l'arbre Par matière : enregistre la référence sans notifier
        const debut = service.synchroniserCompteursArbreDetails("Semestre 3", [
            {nom: "R3-01 Dev Web", noteCount: 2},
            {nom: "R3-02 BD", noteCount: 1}
        ]);
        assert.equal(debut.size, 0);

        // Visite ultérieure : R3-02 passe de 1 à 2 notes avant tout clic sur la matière
        nowMs += 60_000;
        const apresAjout = service.synchroniserCompteursArbreDetails("Semestre 3", [
            {nom: "R3-01 Dev Web", noteCount: 2},
            {nom: "R3-02 BD", noteCount: 2}
        ]);
        assert.equal(apresAjout.has("r3.02"), true);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.02"), true);

        // Après 72 h, la détection automatique expire
        nowMs += 72 * 3600 * 1000 + 1;
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").size, 0);

        // Test marquerSemestreToutVu avec une note active
        const semA = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.03 Analyse (10)", "DS", [])
        ]);
        const semB = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.03 Analyse (10)", "DS", [{grade: 16.0, coefficient: 1}])
        ]);
        service.enregistrerComparaisonSemestres("Semestre 3", semA, semB);
        assert.equal(service.obtenirNouvellesNotesActives("Semestre 3").length, 1);
        service.marquerSemestreToutVu("Semestre 3");
        assert.equal(service.obtenirNouvellesNotesActives("Semestre 3").length, 0);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").size, 0);
    });

    it("n'initialise pas prématurément l'arbre Par matière lorsque la liste des feuilles est vide", () => {
        const stockage = new StockageMemoire();
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin", undefined, () => 50_000);

        // Pendant le chargement AJAX initial, feuilles vaut [] : aucun faux positif au vrai chargement
        assert.equal(service.synchroniserCompteursArbreDetails("Semestre 3", []).size, 0);

        const premierChargementReel = service.synchroniserCompteursArbreDetails("Semestre 3", [
            {nom: "R3-01 Dev Web", noteCount: 3},
            {nom: "R3-02 BD", noteCount: 2}
        ]);
        assert.equal(premierChargementReel.size, 0);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").size, 0);
    });

    it("réactive la notification d'une matière déjà marquée vue lorsqu'une note suivante est publiée", () => {
        const stockage = new StockageMemoire();
        let nowMs = 100_000;
        const service = new SuiviNouvellesNotes(stockage, () => "Alice Martin", undefined, () => nowMs);

        const sem1 = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS", [{grade: 12.0, coefficient: 1}])
        ]);
        const sem2 = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS", [
                {grade: 12.0, coefficient: 1},
                {grade: 15.0, coefficient: 1}
            ])
        ]);
        const sem3 = creerSemestrePourDiff([
            creerUEAvecRessource("UE3.1", 1, "R3.01 Dev Web (15)", "DS", [
                {grade: 12.0, coefficient: 1},
                {grade: 15.0, coefficient: 1},
                {grade: 17.0, coefficient: 1}
            ])
        ]);

        service.enregistrerComparaisonSemestres("Semestre 3", undefined, sem1);
        service.enregistrerComparaisonSemestres("Semestre 3", sem1, sem2);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), true);

        // L'étudiant marque la matière R3.01 comme vue
        service.marquerMatiereVue("Semestre 3", "R3-01 Développement web");
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), false);

        // Plus tard, une nouvelle note est ajoutée dans R3.01 : elle doit être détectée à nouveau
        nowMs += 60_000;
        service.enregistrerComparaisonSemestres("Semestre 3", sem2, sem3);
        assert.equal(service.obtenirNouvellesNotesActives("Semestre 3").length, 1);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), true);

        // Et même via hausse de compteur d'arbre uniquement après acquittement
        service.marquerMatiereVue("Semestre 3", "R3-01 Développement web");
        service.synchroniserCompteursArbreDetails("Semestre 3", [{nom: "R3-01 Dev Web", noteCount: 3}]);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), false);

        nowMs += 60_000;
        service.synchroniserCompteursArbreDetails("Semestre 3", [{nom: "R3-01 Dev Web", noteCount: 4}]);
        assert.equal(service.obtenirMatieresAvecNouvellesNotes("Semestre 3").has("r3.01"), true);
    });
});

