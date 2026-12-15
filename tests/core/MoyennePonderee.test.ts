import test from "node:test";
import assert from "node:assert/strict";
import {calculerMoyennePonderee} from "../../src/core/model/math/MoyennePonderee";

test("calculerMoyennePonderee : calcule correctement une moyenne pondérée nominale", () => {
    const moyenne = calculerMoyennePonderee([
        {moyenne: 15, coefficient: 2},
        {moyenne: 12, coefficient: 1}
    ]);
    assert.equal(moyenne, 14);
});

test("calculerMoyennePonderee : ignore les éléments null, non finis ou à coefficient <= 0", () => {
    const moyenne = calculerMoyennePonderee([
        {moyenne: null, coefficient: 5},
        {moyenne: Number.NaN, coefficient: 4},
        {moyenne: 20, coefficient: 0},
        {moyenne: 20, coefficient: -2},
        {moyenne: 10, coefficient: 2},
        {moyenne: 16, coefficient: 2}
    ]);
    assert.equal(moyenne, 13);
});

test("calculerMoyennePonderee : retourne null si aucun élément exploitable n'est fourni", () => {
    assert.equal(calculerMoyennePonderee([]), null);
    assert.equal(
        calculerMoyennePonderee([
            {moyenne: null, coefficient: 3},
            {moyenne: 14, coefficient: 0}
        ]),
        null
    );
});
