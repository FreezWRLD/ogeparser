import {describe, it} from "node:test";
import assert from "node:assert/strict";
import {
    classifierStatutParSeuils,
    HistoriqueMoyennes
} from "../../src/versions/max/services/HistoriqueMoyennes";
import {IPreferencesStockage} from "../../src/versions/max/storage/PreferencesStockage";
import {rendreTimelineEvolution} from "../../src/versions/max/views/RenduTimelineEvolution";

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

describe("HistoriqueMoyennes et RenduTimelineEvolution", () => {
    it("enregistre les snapshots officiels en dédupliquant les doublons consécutifs identiques", () => {
        const stockage = new StockageMemoire();
        const service = new HistoriqueMoyennes(stockage, () => "Alice Martin");

        service.enregistrerSnapshot("Semestre 3", {timestampMs: 1000, moyenne: 12.40, statut: "valide"});
        // Doublon exact : doit être ignoré
        service.enregistrerSnapshot("Semestre 3", {timestampMs: 2000, moyenne: 12.401, statut: "valide"});
        // Même moyenne mais changement de statut : doit être conservé
        service.enregistrerSnapshot("Semestre 3", {timestampMs: 3000, moyenne: 12.40, statut: "bloque"});
        // Nouvelle moyenne : doit être conservée
        service.enregistrerSnapshot("Semestre 3", {timestampMs: 4000, moyenne: 9.25, statut: "passe"});

        const points = service.construireTimeline("Semestre 3");
        assert.equal(points.length, 3);
        assert.equal(points[0].statut, "valide");
        assert.equal(points[1].statut, "bloque");
        assert.equal(points[2].statut, "passe");
    });

    it("fusionne les évaluations datées et reconstruit l'évolution chronologique", () => {
        const stockage = new StockageMemoire();
        const service = new HistoriqueMoyennes(stockage, () => "Alice Martin");

        service.enregistrerSnapshot("Semestre 3", {timestampMs: 1700000000000, moyenne: 11.5, statut: "valide"});
        service.enregistrerEvaluationsDatees("Semestre 3", [
            {
                id: "ev-2",
                dateTexte: "20/11/2026",
                timestampMs: new Date(2026, 10, 20).getTime(),
                noteSur20: 9,
                coefficient: 1,
                matiere: "R3.02",
                libelle: "TP 1"
            },
            {
                id: "ev-1",
                dateTexte: "10/10/2026",
                timestampMs: new Date(2026, 9, 10).getTime(),
                noteSur20: 7,
                coefficient: 1,
                matiere: "R3.01",
                libelle: "DS 1"
            },
            {
                id: "ev-3",
                dateTexte: "05/12/2026",
                timestampMs: new Date(2026, 11, 5).getTime(),
                noteSur20: 15,
                coefficient: 2,
                matiere: "R3.03",
                libelle: "Projet"
            }
        ]);

        // Une nouvelle visite sur une même évaluation avec la même note ne doit pas créer de doublon
        service.enregistrerEvaluationsDatees("Semestre 3", [
            {
                id: "ev-1",
                dateTexte: "10/10/2026",
                timestampMs: new Date(2026, 9, 10).getTime(),
                noteSur20: 7,
                coefficient: 1,
                matiere: "R3.01",
                libelle: "DS 1"
            }
        ]);

        const points = service.construireTimeline("Semestre 3");
        assert.equal(points.length, 3);
        assert.equal(points[0].dateLabel, "10/10/2026");
        assert.equal(points[0].moyenne, 7);
        assert.equal(points[0].statut, "invalide");

        // Cumul pondéré au 20/11 : (7 + 9) / 2 = 8.00 -> passe
        assert.equal(points[1].dateLabel, "20/11/2026");
        assert.equal(points[1].moyenne, 8);
        assert.equal(points[1].statut, "passe");

        // Cumul pondéré au 05/12 : (7 + 9 + 15*2) / 4 = 11.50 -> valide
        assert.equal(points[2].dateLabel, "05/12/2026");
        assert.equal(points[2].moyenne, 11.5);
        assert.equal(points[2].statut, "valide");
    });

    it("classifie correctement les 4 statuts (Valide, Passe, Invalide, Bloqué)", () => {
        assert.equal(classifierStatutParSeuils(12), "valide");
        assert.equal(classifierStatutParSeuils(10), "valide");
        assert.equal(classifierStatutParSeuils(9.5), "passe");
        assert.equal(classifierStatutParSeuils(8), "passe");
        assert.equal(classifierStatutParSeuils(7.99), "invalide");
        assert.equal(classifierStatutParSeuils(14, true), "bloque");
    });

    it("génère le SVG de timeline avec seuils, statuts, état vide/1 point et échappement XSS", () => {
        const vide = rendreTimelineEvolution([], {repliable: false, compact: true});
        assert.ok(vide.includes("oge-evo-panel is-compact"));
        assert.ok(vide.includes("oge-evo-empty"));

        const unPoint = rendreTimelineEvolution([{
            timestampMs: 1000,
            dateLabel: "10/10",
            libelle: "Relevé initial",
            moyenne: 11.2,
            statut: "valide",
            source: "snapshot",
            estBloque: false
        }], {repliable: false, compact: true});
        assert.ok(unPoint.includes("oge-evo-single-hint"));
        assert.ok(unPoint.includes('viewBox="0 0 680 220"'));

        const html = rendreTimelineEvolution([
            {timestampMs: 1000, dateLabel: "10/10", libelle: "DS <script>alert(1)</script>", moyenne: 7.4, statut: "invalide", source: "reconstruit", estBloque: false},
            {timestampMs: 2000, dateLabel: "25/10", libelle: "TP \"onload=alert(1)", moyenne: 9.1, statut: "passe", source: "reconstruit", estBloque: false},
            {timestampMs: 3000, dateLabel: "10/11", libelle: "Projet", moyenne: 11.8, statut: "valide", source: "reconstruit", estBloque: false},
            {timestampMs: 4000, dateLabel: "01/12", libelle: "Jury dette BUT1", moyenne: 12.1, statut: "bloque", source: "snapshot", estBloque: true}
        ], {repliable: false, compact: true});

        assert.ok(html.includes('viewBox="0 0 680 220"'));
        assert.ok(html.includes("oge-evo-band is-valide"));
        assert.ok(html.includes("oge-evo-band is-passe"));
        assert.ok(html.includes("oge-evo-band is-invalide"));
        assert.ok(html.includes("oge-evo-threshold is-ten"));
        assert.ok(html.includes("oge-evo-threshold is-eight"));
        assert.ok(html.includes("oge-evo-point is-invalide"));
        assert.ok(html.includes("oge-evo-point is-passe"));
        assert.ok(html.includes("oge-evo-point is-valide"));
        assert.ok(html.includes("oge-evo-point is-bloque"));
        assert.ok(html.includes("oge-evo-point-halo"));
        assert.ok(html.includes("Invalide"));
        assert.ok(html.includes("Passe"));
        assert.ok(html.includes("Valide"));
        assert.ok(html.includes("Bloqué"));
        assert.equal(html.includes("<script>"), false, "Les libellés XSS doivent être échappés");
        assert.equal(html.includes("\"onload=alert(1)"), false, "Les attributs malveillants doivent être échappés");
    });
});
