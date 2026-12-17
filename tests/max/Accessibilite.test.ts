import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {Semestre} from "../../src/core/model/elements/Semestre";
import {UE} from "../../src/core/model/elements/UE";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";
import {EvaluateurValidationBUT} from "../../src/core/model/validation/EvaluateurValidationBUT";
import {renderJourneySection} from "../../src/versions/max/JourneyRenderer";
import {SimulateurNotes} from "../../src/versions/max/simulation/SimulateurNotes";
import {RenduDashboardMax} from "../../src/versions/max/views/RenduDashboardMax";

function hexToRgb(hex: string): [number, number, number] {
    const norm = hex.replace("#", "");
    return [
        parseInt(norm.slice(0, 2), 16) / 255,
        parseInt(norm.slice(2, 4), 16) / 255,
        parseInt(norm.slice(4, 6), 16) / 255
    ];
}

function relativeLuminance(hex: string): number {
    const chan = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const [r, g, b] = hexToRgb(hex).map(chan);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
    const l1 = relativeLuminance(fgHex);
    const l2 = relativeLuminance(bgHex);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
}

test("Palette sombre & claire : respecte le ratio de contraste WCAG 2.1 AA (>= 4.5:1) (#10)", () => {
    const darkBg = "#0f1015";
    const darkColors = ["#f8fafc", "#d5dfeb", "#a8b7cc", "#94a3b8", "#38bdf8", "#34d399", "#fde047", "#fbbf24", "#fb923c", "#fb7185", "#d8b4fe"];
    for (const fg of darkColors) {
        const ratio = contrastRatio(fg, darkBg);
        assert.ok(ratio >= 4.5, `Contraste insuffisant en mode sombre pour ${fg} sur ${darkBg} (${ratio.toFixed(2)})`);
    }

    const lightBg = "#e9f1f7";
    const lightColors = ["#0f172a", "#1e293b", "#334155", "#475569", "#0369a1", "#065f46", "#92400e", "#9a3412", "#9f1239", "#6b21a8", "#be123c", "#c2410c", "#854d0e", "#047857", "#7e22ce"];
    for (const fg of lightColors) {
        const ratio = contrastRatio(fg, lightBg);
        assert.ok(ratio >= 4.5, `Contraste insuffisant en mode clair pour ${fg} sur ${lightBg} (${ratio.toFixed(2)})`);
    }
});

test("RenduDashboardMax & JourneyRenderer : expose landmarks main/h1, ARIA et libellés accessibles (#10)", () => {
    const note = new Note({grade: 14.5, coefficient: 1});
    const sec = new Section(1, [note], "DS");
    const res = new Ressource(1, [sec], "R3.01 Dev Web");
    const ue = new UE(1, [res], -1, "UE 3.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const sem = new Semestre([ue]);
    const sim = new SimulateurNotes(sem, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsGlobales();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(3, [{competence: 1, moyenne: 14.5}]);

    const rendu = new RenduDashboardMax();
    const headerHtml = rendu.rendreControlesEntete("max");
    assert.ok(headerHtml.includes('role="group"'));
    assert.ok(headerHtml.includes('aria-pressed="true"'));

    const dashHtml = rendu.rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S3", isActive: true}],
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null
    });

    const semTabsHtml = rendu.rendreSelecteurSemestres([{index: 0, label: "S3", isActive: true}]);
    assert.ok(semTabsHtml.includes('role="tablist"'));
    assert.ok(semTabsHtml.includes('role="tab" aria-selected="true"'));

    assert.ok(dashHtml.includes('<main class="oge-dashboard"'));
    assert.ok(dashHtml.includes('<h1 class="oge-sr-only">'));
    assert.ok(dashHtml.includes('role="button" tabindex="0" aria-expanded="true"'));

    const modalHtml = rendu.rendreCoucheFlottante(sim, true, null, "");
    assert.ok(modalHtml.includes('aria-label="Diminuer la note"'));
    assert.ok(modalHtml.includes('aria-label="Augmenter la note"'));
    assert.ok(modalHtml.includes('aria-label="Diminuer le coefficient"'));
    assert.ok(modalHtml.includes('aria-label="Augmenter le coefficient"'));

    const journeyHtml = renderJourneySection(
        {
            slots: [{
                n: 3,
                sem: {
                    key: "S3",
                    semester: 3,
                    year: "2026/2027",
                    state: "ongoing",
                    juryDate: null,
                    average: 14.5,
                    promo: 12.0,
                    validated: 3,
                    total: 3,
                    notesCount: 10,
                    fetchedAt: "2026-12-16T00:00:00Z",
                    ues: [
                        {code: "UE3.1", sem: 3, comp: 1, name: "UE 3.1 Réaliser", short: "Réaliser", coef: 1, poleCCCoeff: 60, poleSAECoeff: 40, saeIndex: 1, value: 15.0, promo: 12.0, resources: []},
                        {code: "UE3.2", sem: 3, comp: 2, name: "UE 3.2 Optimiser", short: "Optimiser", coef: 1, poleCCCoeff: 60, poleSAECoeff: 40, saeIndex: 1, value: 13.0, promo: 11.5, resources: []},
                        {code: "UE3.3", sem: 3, comp: 3, name: "UE 3.3 Administrer", short: "Administrer", coef: 1, poleCCCoeff: 60, poleSAECoeff: 40, saeIndex: 1, value: 14.0, promo: 12.2, resources: []}
                    ]
                },
                tab: null,
                state: "ongoing"
            }],
            comps: [],
            years: [],
            overall: [null, null, 14.5, null, null, null],
            promo: [null, null, null, null, null, null]
        },
        [],
        0,
        false,
        false
    );
    assert.equal(journeyHtml.includes('role="list"'), false);
    assert.ok(journeyHtml.includes('role="group" aria-label="Frise des semestres S1 à S6"'));
    assert.ok(journeyHtml.includes("oge-radar-svg"));
    assert.ok(journeyHtml.includes("oge-radar-threshold-10"));
    assert.ok(journeyHtml.includes("oge-radar-threshold-8"));
    assert.ok(journeyHtml.includes("Profil de compétences"));
});
