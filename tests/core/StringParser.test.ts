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

test("StringParser.NormalizeGrade : normalise sur 20 et retourne null si invalide", () => {
    assert.equal(StringParser.NormalizeGrade("15/20"), 15);
    assert.equal(StringParser.NormalizeGrade("7,5/10"), 15);
    assert.equal(StringParser.NormalizeGrade("0/20"), 0);
    assert.equal(StringParser.NormalizeGrade("14/0"), null);
    assert.equal(StringParser.NormalizeGrade("ABS"), null);
    assert.equal(StringParser.NormalizeGrade(""), null);
});

test("StringParser.GetNotesFromSectionInnerText : extrait plusieurs notes et coefficients", () => {
    const notes = StringParser.GetNotesFromSectionInnerText(
        "TP [ 15.00/20.0 (2.0)  7,5/10 (1,5)  12.00/20 ] (3.5)"
    );
    assert.equal(notes.length, 3);
    assert.deepEqual(notes[0], {grade: 15, coefficient: 2});
    assert.deepEqual(notes[1], {grade: 15, coefficient: 1.5});
    assert.deepEqual(notes[2], {grade: 12, coefficient: 1});
});

test("StringParser.GetNotesFromSectionInnerText : retourne un tableau vide sans crochets", () => {
    assert.deepEqual(StringParser.GetNotesFromSectionInnerText("Aucune note"), []);
    assert.deepEqual(StringParser.GetNotesFromSectionInnerText(""), []);
});
