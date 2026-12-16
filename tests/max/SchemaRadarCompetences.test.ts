import test from "node:test";
import assert from "node:assert/strict";
import {
    calculerPointPolygone,
    PointCompetenceRadar,
    rendreSchemaRadarCompetences
} from "../../src/versions/max/views/SchemaRadarCompetences";

test("calculerPointPolygone : positionne le sommet 0 en haut et le centre à 0/20 (#9)", () => {
    const centre = calculerPointPolygone(190, 160, 100, 0, 0, 6);
    assert.deepEqual(centre, {x: 190, y: 160});

    const haut = calculerPointPolygone(190, 160, 100, 20, 0, 6);
    assert.deepEqual(haut, {x: 190, y: 60});

    const moitie = calculerPointPolygone(190, 160, 100, 10, 0, 6);
    assert.deepEqual(moitie, {x: 190, y: 110});

    const bas = calculerPointPolygone(190, 160, 100, 20, 3, 6);
    assert.deepEqual(bas, {x: 190, y: 260});
});

test("rendreSchemaRadarCompetences : génère un hexagone avec seuils 10 et 8, gère null/bloqué et échappe XSS (#9)", () => {
    const points: PointCompetenceRadar[] = [
        {numero: 1, libelle: "Réaliser", moyenne: 14.5},
        {numero: 2, libelle: "Optimiser", moyenne: 9.2, estBloquee: true},
        {numero: 3, libelle: "Administrer", moyenne: 11.0},
        {numero: 4, libelle: "Gérer", moyenne: null},
        {numero: 5, libelle: "Conduire", moyenne: 7.4},
        {numero: 6, libelle: 'Collaborer <script>alert(1)</script>', moyenne: 13.0}
    ];

    const htmlOuvert = rendreSchemaRadarCompetences(points, true);
    assert.ok(htmlOuvert.includes('aria-expanded="true"'));
    assert.ok(htmlOuvert.includes("oge-radar-threshold-10"));
    assert.ok(htmlOuvert.includes("oge-radar-threshold-8"));
    assert.ok(htmlOuvert.includes("oge-radar-point Violet"));
    assert.ok(htmlOuvert.includes("oge-radar-point Green"));
    assert.ok(htmlOuvert.includes("oge-radar-point Red"));
    assert.ok(htmlOuvert.includes("oge-radar-point Black"));
    assert.ok(htmlOuvert.includes("N/A"));
    assert.equal(htmlOuvert.includes("<script>"), false);
    assert.ok(htmlOuvert.includes("&lt;script&gt;"));

    const htmlRepli = rendreSchemaRadarCompetences(points.slice(0, 2), true);
    assert.ok(htmlRepli.includes("oge-radar-bars"));

    const htmlFerme = rendreSchemaRadarCompetences(points, false);
    assert.ok(htmlFerme.includes('aria-expanded="false"'));
    assert.equal(htmlFerme.includes("oge-radar-svg"), false);
});
