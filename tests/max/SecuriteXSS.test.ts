import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {Semestre} from "../../src/core/model/elements/Semestre";
import {UE} from "../../src/core/model/elements/UE";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";
import {EvaluateurValidationBUT} from "../../src/core/model/validation/EvaluateurValidationBUT";
import {escapeHtml} from "../../src/versions/max/DomUtils";
import {SimulateurNotes} from "../../src/versions/max/simulation/SimulateurNotes";
import {RenduDashboardMax} from "../../src/versions/max/views/RenduDashboardMax";

test("escapeHtml : neutralise toutes les séquences HTML et attributs dangereux", () => {
    const payload = `<img src="x" onerror='alert(1)'> & <script>alert("xss")</script>`;
    const echappe = escapeHtml(payload);
    assert.equal(echappe.includes("<"), false);
    assert.equal(echappe.includes(">"), false);
    assert.equal(echappe.includes('"'), false);
    assert.equal(echappe.includes("'"), false);
    assert.ok(echappe.includes("&lt;img"));
    assert.ok(echappe.includes("&quot;x&quot;"));
    assert.ok(echappe.includes("&#39;alert(1)&#39;"));
});

test("RenduDashboardMax : échappe les payloads XSS injectés via le DOM OGE ou la simulation", () => {
    const xssUE = `UE1.1 Réaliser <img src=x onerror=alert('ue')>`;
    const xssRes = `R1.01 "><script>alert('res')</script>`;
    const xssSec = `DS <svg onload=alert('sec')>`;
    const xssTab = `Semestre 1 " onmouseover="alert('tab')`;
    const xssJury = `5 Mars 2027 <script>alert('jury')</script>`;

    const note = new Note({grade: 14, coefficient: 1});
    const sec = new Section(1, [note], xssSec);
    const res = new Ressource(1, [sec], xssRes);
    const ue = new UE(1, [res], -1, xssUE, new StrategieCalculPolesBUT(), 60, 40);
    const semestre = new Semestre([ue]);

    const sim = new SimulateurNotes(semestre, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsGlobales();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(1, [{competence: 1, moyenne: 14}]);

    const rendu = new RenduDashboardMax();
    const htmlDashboard = rendu.rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: xssTab, isActive: true}],
        activeSemNum: 1,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: xssJury
    });

    const htmlModale = rendu.rendreCoucheFlottante(
        sim,
        true,
        {
            id: `id" onclick="alert(1)`,
            label: `<script>alert('edit')</script>`,
            originalGrade: 14,
            currentGrade: 14,
            isCustom: false
        },
        `"><script>alert('input')</script>`
    );

    const htmlModaleAjout = rendu.rendreCoucheFlottante(
        sim,
        true,
        null,
        `"><script>alert('input')</script>`
    );

    for (const html of [htmlDashboard, htmlModale, htmlModaleAjout]) {
        assert.equal(html.includes("<script>"), false);
        assert.equal(html.includes("<img "), false);
        assert.equal(html.includes("<svg onload="), false);
        assert.equal(html.includes('onmouseover="alert'), false);
    }
});
