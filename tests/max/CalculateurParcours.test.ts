import test from "node:test";
import assert from "node:assert/strict";
import {EvaluateurValidationBUT} from "../../src/core/model/validation/EvaluateurValidationBUT";
import {CalculateurParcours} from "../../src/versions/max/services/CalculateurParcours";
import {StoredSemester, StoredTabInfo} from "../../src/versions/max/services/ParseurBilanHtml";

function creerSemestreStocke(numSemestre: number, year: string, moyennesParComp: Record<number, number>): StoredSemester {
    const ues = Object.entries(moyennesParComp).map(([compStr, val]) => {
        const comp = parseInt(compStr, 10);
        return {
            code: `UE${numSemestre}.${comp}`,
            sem: numSemestre,
            comp,
            name: `UE${numSemestre}.${comp} Compétence ${comp}`,
            short: `C${comp}`,
            coef: 1,
            poleCCCoeff: 60,
            poleSAECoeff: 40,
            saeIndex: -1,
            value: val,
            promo: 11,
            resources: []
        };
    });

    const avg = ues.reduce((acc, u) => acc + (u.value ?? 0), 0) / ues.length;
    return {
        key: `Semestre ${numSemestre} (${year})`,
        semester: numSemestre,
        year,
        state: "final",
        juryDate: null,
        ues,
        average: avg,
        promo: 11,
        validated: ues.filter(u => (u.value ?? 0) >= 10).length,
        total: ues.length,
        notesCount: 10,
        fetchedAt: "2026-06-01T00:00:00.000Z"
    };
}

test("CalculateurParcours : propage l'historique RCUE BUT 1 vers BUT 2 et applique la surcharge active", () => {
    const calculateur = new CalculateurParcours(new EvaluateurValidationBUT());
    const s1 = creerSemestreStocke(1, "2024–2025", {1: 12, 2: 12, 3: 13, 4: 9, 5: 12, 6: 12});
    const s2 = creerSemestreStocke(2, "2024–2025", {1: 12, 2: 12, 3: 13, 4: 9, 5: 12, 6: 12});
    const s3 = creerSemestreStocke(3, "2025–2026", {1: 12, 2: 12, 3: 13, 4: 9, 5: 12, 6: 12});
    const s4 = creerSemestreStocke(4, "2025–2026", {1: 12, 2: 12, 3: 13, 4: 9, 5: 12, 6: 12});

    const cache: Record<string, StoredSemester> = {
        [s1.key]: s1,
        [s2.key]: s2,
        [s3.key]: s3,
        [s4.key]: s4
    };
    const tabs: StoredTabInfo[] = [
        {index: 0, title: s4.key, year: "2025–2026", semester: 4, active: true},
        {index: 1, title: s3.key, year: "2025–2026", semester: 3, active: false},
        {index: 2, title: s2.key, year: "2024–2025", semester: 2, active: false},
        {index: 3, title: s1.key, year: "2024–2025", semester: 1, active: false}
    ];

    const parcoursSansSimu = calculateur.calculerParcours(cache, tabs);
    const but2SansSimu = parcoursSansSimu.years[1];
    assert.equal(but2SansSimu.verdict?.passage, false);
    assert.equal(but2SansSimu.verdict?.aBlocage, true);
    assert.equal(but2SansSimu.rows.find(r => r.comp === 4)?.statut, "bloquee_dette_but1");

    // Surcharge simulée sur S4 qui remonte C4 à 12 -> RCUE BUT2 de C4 passe à (9+12)/2 = 10.5 >= 10 -> dette levée !
    const parcoursAvecSimu = calculateur.calculerParcours(cache, tabs, {
        key: s4.key,
        ueAverages: [12, 12, 13, 12, 12, 12],
        semesterAvg: 12.17
    });
    const but2AvecSimu = parcoursAvecSimu.years[1];
    assert.equal(but2AvecSimu.verdict?.passage, true);
    assert.equal(but2AvecSimu.verdict?.year, true);
});
