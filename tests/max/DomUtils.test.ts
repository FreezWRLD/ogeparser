import test from "node:test";
import assert from "node:assert/strict";
import {
    cleanText,
    formatCoeff,
    formaterLibelleSemestreCourt,
    formaterLibellesSemestresCourts,
    inferCompetencyNumber,
    simplifyUEName
} from "../../src/versions/max/DomUtils";

test("DomUtils : cleanText, simplifyUEName, formatCoeff et inferCompetencyNumber", () => {
    assert.equal(cleanText("  UE1.1 \u00a0 Réaliser\n\t un dev  "), "UE1.1 Réaliser un dev");

    assert.equal(simplifyUEName("UE 1.1 - Réaliser un développement d'application", 0), "Réaliser");
    assert.equal(simplifyUEName("", 2), "UE 3");

    assert.equal(formatCoeff(3), "3");
    assert.equal(formatCoeff(1.256), "1.26");
    assert.equal(formatCoeff(null), "1");
    assert.equal(formatCoeff(Number.NaN), "1");

    assert.equal(inferCompetencyNumber("UE 2.4 - Gérer des données", 0), 4);
    assert.equal(inferCompetencyNumber("Collaborer au sein d'une équipe", 0), 6);
    assert.equal(inferCompetencyNumber("Intitulé inconnu", 2), 3);
});

test("DomUtils : simplifie les libellés de semestres longs en S1..S6 et désambiguïse les doublons (#7)", () => {
    assert.equal(formaterLibelleSemestreCourt("2026/2027-INFO-BUT-2-CDV-Semestre 3"), "S3");
    assert.equal(formaterLibelleSemestreCourt("2025/2026-INFO-BUT-1-Semestre 01"), "S1");
    assert.equal(formaterLibelleSemestreCourt("Année spéciale"), "Année spéciale");

    assert.deepEqual(
        formaterLibellesSemestresCourts([
            "2025/2026-INFO-BUT-1-Semestre 1",
            "2025/2026-INFO-BUT-1-Semestre 2",
            "2026/2027-INFO-BUT-2-CDV-Semestre 3"
        ]),
        ["S1", "S2", "S3"]
    );

    assert.deepEqual(
        formaterLibellesSemestresCourts([
            "2025/2026-INFO-BUT-2-Semestre 3",
            "2026/2027-INFO-BUT-2-Semestre 3",
            "2026/2027-INFO-BUT-2-Semestre 4"
        ]),
        ["S3 (25–26)", "S3 (26–27)", "S4"]
    );
});
