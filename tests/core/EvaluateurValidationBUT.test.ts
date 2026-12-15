import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {UE} from "../../src/core/model/elements/UE";
import {EvaluateurValidationBUT} from "../../src/core/model/validation/EvaluateurValidationBUT";
import {IReglesValidationBUT} from "../../src/core/model/validation/ReglesValidationBUT";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";

function creerUEDummy(nom: string, moyenne: number | null, ects: number | null = null): UE {
    const ressources = moyenne === null
        ? []
        : [new Ressource(1, [new Section(1, [new Note({grade: moyenne, coefficient: 1})], "Éval")], "R")];
    return new UE(1, ressources, -1, nom, new StrategieCalculPolesBUT(), 60, 40, ects);
}

test("EvaluateurValidationBUT.calculerEctsValides : retourne null sans ECTS connus et calcule exactement s'ils sont fournis", () => {
    const evaluateur = new EvaluateurValidationBUT();
    const uesSansEcts = [
        creerUEDummy("UE1.1 Réaliser", 13),
        creerUEDummy("UE1.2 Optimiser", 9)
    ];
    assert.equal(evaluateur.calculerEctsValides(uesSansEcts), null);

    const uesAvecEcts = [
        creerUEDummy("UE1.1 Réaliser", 13, 8),
        creerUEDummy("UE1.2 Optimiser", 9, 4)
    ];
    assert.deepEqual(evaluateur.calculerEctsValides(uesAvecEcts), {acquis: 8, total: 12});

    // Vérifie la prise en compte des moyennes simulées
    assert.deepEqual(evaluateur.calculerEctsValides(uesAvecEcts, [13, 10.5]), {acquis: 12, total: 12});
});

test("EvaluateurValidationBUT : règle de dette BUT 1 -> BUT 2 et compétences terminales BUT 2", () => {
    const evaluateur = new EvaluateurValidationBUT();

    // BUT 1 : C4 compensable (9.0) car 5/6 >= 10 et aucune < 8
    const bilanBUT1 = evaluateur.evaluerBilanAnnuel(1, [
        {competence: 1, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
        {competence: 2, moyenneSemestreImpair: 11, moyenneSemestrePair: 11},
        {competence: 3, moyenneSemestreImpair: 13, moyenneSemestrePair: 13},
        {competence: 4, moyenneSemestreImpair: 9, moyenneSemestrePair: 9},
        {competence: 5, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
        {competence: 6, moyenneSemestreImpair: 11, moyenneSemestrePair: 11}
    ]);
    assert.equal(bilanBUT1.passageAutorise, true);
    assert.equal(bilanBUT1.anneeValidee, false);

    const historiqueBUT1 = new Map(bilanBUT1.lignes.map(l => [l.competence, l.moyenneRCUE]));

    // BUT 2 : C4 est de nouveau à 9.0 -> bloquée par la dette BUT 1 même si 5/6 >= 10
    const bilanBUT2Dette = evaluateur.evaluerBilanAnnuel(
        2,
        [
            {competence: 1, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
            {competence: 2, moyenneSemestreImpair: 11, moyenneSemestrePair: 11},
            {competence: 3, moyenneSemestreImpair: 13, moyenneSemestrePair: 13},
            {competence: 4, moyenneSemestreImpair: 9, moyenneSemestrePair: 9},
            {competence: 5, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
            {competence: 6, moyenneSemestreImpair: 11, moyenneSemestrePair: 11}
        ],
        historiqueBUT1
    );
    assert.equal(bilanBUT2Dette.passageAutorise, false);
    assert.equal(bilanBUT2Dette.aBlocage, true);
    assert.equal(bilanBUT2Dette.lignes.find(l => l.competence === 4)?.statut, "bloquee_dette_but1");

    // BUT 2 : sans dette BUT 1, C2 (< 10) bloque quand même car C2 est terminale en BUT 2
    const bilanBUT2Terminale = evaluateur.evaluerBilanAnnuel(
        2,
        [
            {competence: 1, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
            {competence: 2, moyenneSemestreImpair: 9, moyenneSemestrePair: 9},
            {competence: 3, moyenneSemestreImpair: 13, moyenneSemestrePair: 13},
            {competence: 4, moyenneSemestreImpair: 11, moyenneSemestrePair: 11},
            {competence: 5, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
            {competence: 6, moyenneSemestreImpair: 11, moyenneSemestrePair: 11}
        ],
        historiqueBUT1
    );
    assert.equal(bilanBUT2Terminale.passageAutorise, false);
    assert.equal(bilanBUT2Terminale.aBlocage, true);
    assert.equal(bilanBUT2Terminale.lignes.find(l => l.competence === 2)?.statut, "bloquee_terminale_but2");
});

test("EvaluateurValidationBUT : validation stricte >= 10 en BUT 3 (aucune tolérance entre 8 et 10)", () => {
    const evaluateur = new EvaluateurValidationBUT();
    const bilanBUT3 = evaluateur.evaluerBilanAnnuel(3, [
        {competence: 3, moyenneSemestreImpair: 14, moyenneSemestrePair: 14},
        {competence: 4, moyenneSemestreImpair: 12, moyenneSemestrePair: 12},
        {competence: 5, moyenneSemestreImpair: 9.2, moyenneSemestrePair: 9.2}
    ]);
    assert.equal(bilanBUT3.anneeValidee, false);
    assert.equal(bilanBUT3.passageAutorise, false);
    assert.equal(bilanBUT3.lignes[2].statut, "non_validee_but3");

    const evalSem5 = evaluateur.evaluerSemestreEnCours(5, [
        {competence: 3, moyenne: 14},
        {competence: 4, moyenne: 12},
        {competence: 5, moyenne: 9.2}
    ]);
    assert.equal(evalSem5.statut, "invalide");
});

test("EvaluateurValidationBUT (OCP) : accepte des règles personnalisées injectées sans modifier la classe", () => {
    const reglesCustom: IReglesValidationBUT = {
        seuilValidation: 12,
        seuilEliminatoire: 9,
        ratioMinimumValidation: 0.5,
        anneesAvecCompensation: new Set([1]),
        competencesTerminalesParAnnee: new Map(),
        resoudreEctsUE: () => 5
    };
    const evaluateur = new EvaluateurValidationBUT(reglesCustom);
    const evalSem1 = evaluateur.evaluerSemestreEnCours(1, [
        {competence: 1, moyenne: 11},
        {competence: 2, moyenne: 13},
        {competence: 3, moyenne: 12.5}
    ]);
    assert.equal(evalSem1.statut, "passe");
    assert.deepEqual(evaluateur.calculerEctsValides([creerUEDummy("UE1.1", 12)]), {acquis: 5, total: 5});
});
