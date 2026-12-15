import test from "node:test";
import assert from "node:assert/strict";
import {Element} from "../../src/core/model/elements/Element";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {Semestre} from "../../src/core/model/elements/Semestre";
import {UE} from "../../src/core/model/elements/UE";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";

test("Hiérarchie Composite : calcule les moyennes de Note à Semestre et respecte LSP", () => {
    const sec1 = new Section(2, [new Note({grade: 16, coefficient: 1}), new Note({grade: 12, coefficient: 1})], "DS");
    const sec2 = new Section(1, [new Note({grade: 18, coefficient: 1})], "TP");
    const secVide = new Section(3, [], "Vide");

    const resCC = new Ressource(4, [sec1, sec2, secVide], "R1.01 Initiation");
    const resSAE = new Ressource(6, [new Section(1, [new Note({grade: 10, coefficient: 1})], "Rendu")], "SAÉ 1.01");

    // Moyenne de R1.01 : (14 * 2 + 18 * 1) / 3 = 46 / 3
    assert.ok(Math.abs((resCC.Average ?? 0) - 46 / 3) < 1e-9);
    assert.equal(resCC.Nom, "R1.01 Initiation");
    assert.equal(secVide.Average, null);

    const ue1 = new UE(3, [resCC, resSAE], 1, "UE1.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40, 5);
    const ueVide = new UE(2, [], -1, "UE1.2 Optimiser", new StrategieCalculPolesBUT(), 60, 40, null);
    const semestre = new Semestre([ue1, ueVide]);

    // Vérifie le contrat LSP via la classe abstraite Element
    const elements: Element[] = [sec1, resCC, ue1, semestre];
    elements.forEach(el => {
        assert.notEqual(el.Average, null);
    });

    const attenduUE1 = ((46 / 3) * 60 + 10 * 40) / 100;
    assert.ok(Math.abs((ue1.Average ?? 0) - attenduUE1) < 1e-9);
    assert.equal(ue1.Ects, 5);
    assert.equal(ueVide.Average, null);
    assert.ok(Math.abs((semestre.Average ?? 0) - attenduUE1) < 1e-9);
});
