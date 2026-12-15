import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {UE} from "../../src/core/model/elements/UE";
import {StrategieCalculDirectRessources} from "../../src/core/model/strategies/StrategieCalculDirectRessources";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";

test("Stratégies UE : démontre l'écart entre pôles BUT et méthode directe lorsqu'une ressource est neutralisée", () => {
    // Situation PN nominale : pôle Ressources = coeff 60 (R1: 40 + R2 neutralisée: 20 sans notes), pôle SAÉ = coeff 40 (S1: 40)
    const r1 = new Ressource(40, [new Section(1, [new Note({grade: 16, coefficient: 1})], "DS")], "R1");
    const r2Neutralisee = new Ressource(20, [], "R2 Neutralisée");
    const sae = new Ressource(40, [new Section(1, [new Note({grade: 10, coefficient: 1})], "Soutenance")], "SAÉ 1");

    const strategiePoles = new StrategieCalculPolesBUT();
    const strategieDirecte = new StrategieCalculDirectRessources();

    const uePoles = new UE(1, [r1, r2Neutralisee, sae], 2, "UE1.1", strategiePoles, 60, 40);
    const ueDirecte = new UE(1, [r1, r2Neutralisee, sae], 2, "UE1.1", strategieDirecte, 60, 40);

    // Méthode officielle par pôles : R2 étant sans notes, le pôle CC vaut 16 et conserve son poids de 60 % -> (16*60 + 10*40)/100 = 13.6
    assert.ok(Math.abs((uePoles.Average ?? 0) - 13.6) < 1e-9);

    // Méthode directe par ressources : pondère 40 vs 40 -> (16*40 + 10*40)/80 = 13.0
    assert.ok(Math.abs((ueDirecte.Average ?? 0) - 13.0) < 1e-9);
    assert.notEqual(uePoles.Average, ueDirecte.Average);
});

test("StrategieCalculPolesBUT : gère un seul pôle noté sans diviser par le pôle vide", () => {
    const strategie = new StrategieCalculPolesBUT();
    const moyenne = strategie.calculerMoyenneUE({
        ressources: [{moyenne: 14.5, coefficient: 10}],
        moyenneCC: 14.5,
        moyenneSAE: null,
        coeffPoleCC: 60,
        coeffPoleSAE: 40
    });
    assert.equal(moyenne, 14.5);

    const aucune = strategie.calculerMoyenneUE({
        ressources: [],
        moyenneCC: null,
        moyenneSAE: null
    });
    assert.equal(aucune, null);
});
