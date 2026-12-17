import {describe, it} from "node:test";
import assert from "node:assert/strict";
import {
    construireEmpreinteBilan,
    construireEmpreinteDetail,
    construireEmpreinteMatiereDetail,
    EntreeNoteSuivie,
    SuiviNouvellesNotes
} from "../../src/versions/max/services/SuiviNouvellesNotes";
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
});

