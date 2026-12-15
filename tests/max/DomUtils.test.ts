import test from "node:test";
import assert from "node:assert/strict";
import {cleanText, formatCoeff, inferCompetencyNumber, simplifyUEName} from "../../src/versions/max/DomUtils";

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
