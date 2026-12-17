import test from "node:test";
import assert from "node:assert/strict";
import {StringParser} from "../../src/core/model/parsing/StringParser";

test("StringParser.ClearCoefficient : extrait les coefficients entiers et décimaux", () => {
    assert.equal(StringParser.ClearCoefficient("(15.0)"), 15);
    assert.equal(StringParser.ClearCoefficient("Pôle Ressource (60,5)"), 60.5);
    assert.equal(StringParser.ClearCoefficient("12,25"), 12.25);
    assert.equal(StringParser.ClearCoefficient("aucun"), 0);
    assert.equal(StringParser.ClearCoefficient(""), 0);
});

test("StringParser.NormalizeGrade : normalise sur 20 et retourne null si invalide ou date", () => {
    assert.equal(StringParser.NormalizeGrade("15/20"), 15);
    assert.equal(StringParser.NormalizeGrade("7,5/10"), 15);
    assert.equal(StringParser.NormalizeGrade("0/20"), 0);
    assert.equal(StringParser.NormalizeGrade("14/0"), null);
    assert.equal(StringParser.NormalizeGrade("ABS"), null);
    assert.equal(StringParser.NormalizeGrade("15/12/2026"), null);
    assert.equal(StringParser.NormalizeGrade("Visible le 15/12"), null);
    assert.equal(StringParser.NormalizeGrade(""), null);
});

test("StringParser.GetNotesFromSectionInnerText : extrait plusieurs notes et coefficients", () => {
    const notes = StringParser.GetNotesFromSectionInnerText(
        "TP [ 17.00/20.0 (2.0)  7,5/10 (1,5)  12.00/20 ] (3.5)"
    );
    assert.equal(notes.length, 3);
    assert.deepEqual(notes[0], {grade: 17, coefficient: 2});
    assert.deepEqual(notes[1], {grade: 15, coefficient: 1.5});
    assert.deepEqual(notes[2], {grade: 12, coefficient: 1});
});

test("StringParser.GetNotesFromSectionInnerText : ignore les dates et notes programmées (issue #13)", () => {
    assert.deepEqual(
        StringParser.GetNotesFromSectionInnerText("Sprint 2 [ Visible le 15/12/2026 à 18h00 (1.0) ] (3.0)"),
        []
    );
    assert.deepEqual(
        StringParser.GetNotesFromSectionInnerText("Sprint 2 [ 15/12/2026 (1.0) ] (3.0)"),
        []
    );
    assert.deepEqual(
        StringParser.GetNotesFromSectionInnerText("Sprint 2 [ Note programmée le 15/12 (1.0) ] (3.0)"),
        []
    );

    const mixte = StringParser.GetNotesFromSectionInnerText(
        "Sprint 1 [ 12.00/20.0 (1.0)  Note programmée le 15/12/2026 (2.0) ] (3.0)"
    );
    assert.deepEqual(mixte, [{grade: 12, coefficient: 1}]);
});

test("StringParser.ExtraireNoteCelluleDetail : distingue dates programmées et vraies notes (issue #13)", () => {
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("15/12/2026"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "15/12/2026"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("Note visible le 15/12/2026 à 18:00"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "15/12/2026"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("Non saisie"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: false,
        datePublication: null
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("15,00 / 20 (nouvelle note)"), {
        noteBrute: 15,
        bareme: 20,
        estProgrammee: false,
        datePublication: null
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("8.5 / 10"), {
        noteBrute: 8.5,
        bareme: 10,
        estProgrammee: false,
        datePublication: null
    });
});

test("StringParser.GetNotesFromSectionInnerText : retourne un tableau vide sans crochets", () => {
    assert.deepEqual(StringParser.GetNotesFromSectionInnerText("Aucune note"), []);
    assert.deepEqual(StringParser.GetNotesFromSectionInnerText(""), []);
});

test("StringParser : filtre les dates courtes programmées (18/12) sans casser les notes décimales (#34)", () => {
    assert.equal(StringParser.EstFractionDate("18", "12"), true);
    assert.equal(StringParser.EstFractionDate("05", "12"), true);
    assert.equal(StringParser.EstFractionDate("12", "01"), true);
    assert.equal(StringParser.EstFractionDate("15", "20"), false);
    assert.equal(StringParser.EstFractionDate("8.5", "10"), false);
    assert.equal(StringParser.EstFractionDate("18.0", "12.0"), false);
    assert.equal(StringParser.EstFractionDate("10", "10"), false);
    assert.equal(StringParser.EstFractionDate("7", "10"), false);

    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("18/12"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18/12"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("Note18/12"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18/12"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("Note18/12/2026"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18/12/2026"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("18/12 à 18h00"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18/12"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("Affichée : 18/12"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18/12"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("05/12"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "05/12"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("12/01"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "12/01"
    });
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("18-12-2026"), {
        noteBrute: null,
        bareme: 20,
        estProgrammee: true,
        datePublication: "18-12-2026"
    });

    // Vraies notes y compris note bonus avec décimales (ex. 18.00/12 -> 30.00/20)
    assert.deepEqual(StringParser.ExtraireNoteCelluleDetail("18.00/12"), {
        noteBrute: 18,
        bareme: 12,
        estProgrammee: false,
        datePublication: null
    });
    assert.equal(StringParser.NormalizeGrade("18.0/12.0"), 30);
    assert.equal(StringParser.NormalizeGrade("10/10"), 20);
    assert.equal(StringParser.NormalizeGrade("7/10"), 14);
    assert.equal(StringParser.NormalizeGrade("18/12"), null);
    assert.equal(StringParser.NormalizeGrade("05/12"), null);

    assert.deepEqual(
        StringParser.GetNotesFromSectionInnerText("Quiz [ 18/12 (1.0) ] (1.0)"),
        []
    );
    assert.deepEqual(
        StringParser.GetNotesFromSectionInnerText("Quiz [ 18.0/12.0 (1.0) ] (1.0)"),
        [{grade: 30, coefficient: 1}]
    );
});

