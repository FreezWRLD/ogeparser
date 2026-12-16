import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {Semestre} from "../../src/core/model/elements/Semestre";
import {UE} from "../../src/core/model/elements/UE";
import {IUECalculationStrategy} from "../../src/core/model/strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";
import {SimulateurNotes} from "../../src/versions/max/simulation/SimulateurNotes";

function creerSemestreTest(): Semestre {
    const res1UE1 = new Ressource(40, [
        new Section(1, [new Note({grade: 10, coefficient: 1}), new Note({grade: 14, coefficient: 1})], "DS")
    ], "R1.01 Initiation Dev");
    const saeUE1 = new Ressource(40, [
        new Section(1, [new Note({grade: 12, coefficient: 1})], "Rendu")
    ], "SAÉ 1.01");

    const res1UE2 = new Ressource(50, [
        new Section(1, [new Note({grade: 16, coefficient: 1})], "TP")
    ], "R1.01 Initiation Dev");
    const saeUE2 = new Ressource(40, [
        new Section(1, [new Note({grade: 15, coefficient: 1})], "Soutenance")
    ], "SAÉ 1.02");

    const ue1 = new UE(1, [res1UE1, saeUE1], 1, "UE1.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const ue2 = new UE(1, [res1UE2, saeUE2], 1, "UE1.2 Optimiser", new StrategieCalculPolesBUT(), 60, 40);
    return new Semestre([ue1, ue2]);
}

test("SimulateurNotes : bascule, modifie sur barème, rétablit et réinitialise les notes", () => {
    const semestre = creerSemestreTest();
    const sim = new SimulateurNotes(semestre, new StrategieCalculPolesBUT());

    const initStats = sim.calculerStatsGlobales();
    assert.equal(initStats.isSimulated, false);
    assert.equal(initStats.ueAverages[0], 12); // CC=(10+14)/2=12, SAE=12 -> 12
    assert.ok(Math.abs((initStats.globalCCAvg ?? 0) - 14) < 1e-9); // (12 + 16) / 2
    assert.ok(Math.abs((initStats.globalSAEAvg ?? 0) - 13.5) < 1e-9); // (12 + 15) / 2

    const notesUE1 = sim.extraireNotesPourUE(0, semestre.UEList[0]);
    assert.equal(notesUE1.length, 3);

    // Désactive le 10/20 en DS -> CC passe à 14, UE1 = (14*60 + 12*40)/100 = 13.2
    sim.basculerNote(notesUE1[0].id);
    assert.equal(sim.estDesactivee(notesUE1[0].id), true);
    assert.ok(Math.abs((sim.calculerStatsGlobales().ueAverages[0] ?? 0) - 13.2) < 1e-9);

    // Réactive la note puis l'édite avec un barème sur 10 (9/10 -> 18/20)
    sim.basculerNote(notesUE1[0].id);
    sim.modifierNote({
        id: notesUE1[0].id,
        label: "DS",
        originalGrade: notesUE1[0].grade,
        currentGrade: notesUE1[0].grade,
        isCustom: false
    }, 9, 10);
    // CC = (18+14)/2 = 16 -> UE1 = (16*60 + 12*40)/100 = 14.4
    assert.equal(sim.estModifiee(notesUE1[0].id), true);
    assert.ok(Math.abs((sim.calculerStatsGlobales().ueAverages[0] ?? 0) - 14.4) < 1e-9);

    // Rétablit puis réinitialise
    sim.reinitialiserNote(notesUE1[0].id);
    assert.equal(sim.estModifiee(notesUE1[0].id), false);
    assert.equal(sim.calculerStatsGlobales().ueAverages[0], 12);
});

test("SimulateurNotes : réplique une note ajoutée sur toutes les UE partageant la matière et la supprime ensemble", () => {
    const semestre = creerSemestreTest();
    const sim = new SimulateurNotes(semestre, new StrategieCalculPolesBUT());

    sim.ajouterNotePersonnalisee({
        nomRessource: "R1.01 Initiation Dev",
        noteBrute: 20,
        bareme: 20,
        coefficient: 1,
        repliquer: true,
        ueIndexCible: null,
        ueIndexFallback: 0
    });

    assert.equal(sim.NotesPersonnalisees.length, 2);
    const ue1Notes = sim.extraireNotesPourUE(0, semestre.UEList[0]);
    const ue2Notes = sim.extraireNotesPourUE(1, semestre.UEList[1]);
    assert.equal(ue1Notes.some(n => n.isCustom), true);
    assert.equal(ue2Notes.some(n => n.isCustom), true);

    const customIdUE1 = sim.NotesPersonnalisees[0].id;
    sim.supprimerNotePersonnalisee(customIdUE1);
    assert.equal(sim.NotesPersonnalisees.length, 0);
    assert.equal(sim.estSimule(), false);
});

test("SimulateurNotes (DIP) : délègue bien le calcul à la stratégie injectée", () => {
    const semestre = creerSemestreTest();
    const strategieFixe: IUECalculationStrategy = {
        id: "fixe-test",
        nom: "Test",
        description: "Test",
        calculerMoyenneUE: () => 17.25
    };
    const sim = new SimulateurNotes(semestre, strategieFixe);
    const notesUE1 = sim.extraireNotesPourUE(0, semestre.UEList[0]);
    sim.basculerNote(notesUE1[0].id);

    const stats = sim.calculerStatsUE(0, semestre.UEList[0]);
    assert.equal(stats.average, 17.25);
});

test("SimulateurNotes : calculerStatsOfficielles et extraireNotesPourUE(..., false) ignorent les simulations actives (#5)", () => {
    const semestre = creerSemestreTest();
    const sim = new SimulateurNotes(semestre, new StrategieCalculPolesBUT());

    const notesInit = sim.extraireNotesPourUE(0, semestre.UEList[0]);
    sim.basculerNote(notesInit[0].id);
    sim.ajouterNotePersonnalisee({
        nomRessource: "R1.01 Initiation Dev",
        noteBrute: 20,
        bareme: 20,
        coefficient: 2,
        repliquer: false,
        ueIndexCible: 0,
        ueIndexFallback: 0
    });

    const statsSim = sim.calculerStatsGlobales();
    const statsOff = sim.calculerStatsOfficielles();
    assert.equal(statsSim.isSimulated, true);
    assert.equal(statsOff.isSimulated, false);
    assert.equal(statsOff.ueAverages[0], 12);
    assert.equal(sim.compterNotesOfficielles(), 5);
    assert.equal(sim.compterNotesPubliees(), 6);
    assert.equal(sim.extraireNotesPourUE(0, semestre.UEList[0], false).length, 3);
    assert.equal(sim.extraireNotesPourUE(0, semestre.UEList[0], true).length, 4);
});
