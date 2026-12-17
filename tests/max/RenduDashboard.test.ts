import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {Note} from "../../src/core/model/elements/Note";
import {Ressource} from "../../src/core/model/elements/Ressource";
import {Section} from "../../src/core/model/elements/Section";
import {Semestre} from "../../src/core/model/elements/Semestre";
import {UE} from "../../src/core/model/elements/UE";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";
import {EvaluateurValidationBUT} from "../../src/core/model/validation/EvaluateurValidationBUT";
import {StoredSemester} from "../../src/versions/max/services/ParseurBilanHtml";
import {AnalyseurStatistiquesJury} from "../../src/versions/max/services/StatistiquesJury";
import {SimulateurNotes} from "../../src/versions/max/simulation/SimulateurNotes";
import {construireEmpreinteBilan} from "../../src/versions/max/services/SuiviNouvellesNotes";
import {RenduDashboardMax} from "../../src/versions/max/views/RenduDashboardMax";
import {RenduStatsJury} from "../../src/versions/max/views/RenduStatsJury";

test("RenduDashboardMax : aligne Ressources et SAÉ sur la même ligne avec distinction visuelle (#6)", () => {
    const ccNote = new Note({grade: 14.5, coefficient: 1});
    const saeNote = new Note({grade: 16.0, coefficient: 1});
    const resCC = new Ressource(30, [new Section(1, [ccNote], "DS")], "R3.01 Dev Web");
    const resSAE = new Ressource(20, [new Section(1, [saeNote], "Livrable")], "S3.01 Application");
    const ue = new UE(1, [resCC, resSAE], 1, "UE 3.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const sem = new Semestre([ue]);

    const sim = new SimulateurNotes(sem, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsGlobales();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(3, [{competence: 1, moyenne: stats.ueAverages[0]}]);

    const tabs = [{index: 0, label: "S3", fullLabel: "2026/2027-INFO-BUT-2-CDV-Semestre 3", isActive: true}];
    const rendu = new RenduDashboardMax();
    const semSelectorHtml = rendu.rendreSelecteurSemestres(tabs);
    assert.ok(semSelectorHtml.includes("oge-header-semester-selector"));
    assert.ok(semSelectorHtml.includes('data-action="switch-semester"'));
    assert.ok(semSelectorHtml.includes('title="2026/2027-INFO-BUT-2-CDV-Semestre 3"'));

    const html = rendu.rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs,
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null
    });

    assert.equal(html.includes('oge-semester-tabs is-compact'), false, "Le sélecteur de semestres ne doit plus être dans le corps du dashboard");
    assert.equal(html.includes("Compétences ≥ 10"), false, "Compétences >= 10 doit être retiré du header");
    assert.ok(html.includes("oge-hero-poles-subtitle"));
    assert.ok(html.includes("Ressources : <b"));
    assert.ok(html.includes("SAÉ : <b"));
    assert.ok(html.includes('title="Moyenne globale de l&#39;ensemble des ressources du semestre (hors SAÉ)"') || html.includes('title="Moyenne globale de l\'ensemble des ressources du semestre (hors SAÉ)"'));
    assert.ok(html.includes('title="Moyenne globale de l\'ensemble des SAÉ du semestre"'));
    assert.ok(html.includes('<p class="oge-hero-notes-line"'));
    const idxHero = html.indexOf('class="oge-hero-card"');
    assert.ok(idxHero !== -1);

    const idxTop = html.indexOf('<div class="oge-ue-header-top">');
    const idxTitleGroupEnd = html.indexOf('<div class="oge-ue-score-group">');
    const idxFrames = html.indexOf('<div class="oge-ue-frames">');
    const idxProgress = html.indexOf('<div class="oge-ue-progress-track"');
    assert.ok(idxTop !== -1 && idxTitleGroupEnd !== -1 && idxFrames !== -1 && idxProgress !== -1);
    assert.ok(idxFrames > idxTitleGroupEnd, ".oge-ue-frames doit être placé sous .oge-ue-header-top");

    const framesHtml = html.slice(idxFrames, idxProgress);
    assert.ok(framesHtml.includes("oge-ue-stat-box is-ressources"));
    assert.ok(framesHtml.includes("oge-ue-stat-box is-sae"));
    assert.equal(framesHtml.includes("oge-pole-dot"), false, "Les points de couleur doivent être retirés des cases UE");
    assert.equal(framesHtml.includes("oge-pole-weight"), false, "Les pourcentages doivent être retirés des cases UE");
    assert.ok(html.includes("14.50"));
    assert.ok(html.includes("16.00"));
    assert.ok(html.includes("oge-pole-header is-ressources"));
    assert.ok(html.includes("oge-pole-header is-sae"));

    // Mode Bilan (par défaut) : aucune action de simulation dans les cartes
    assert.equal(html.includes("oge-note-edit-btn"), false);
    assert.equal(html.includes('data-action="toggle-note"'), false);
    assert.equal(html.includes("oge-res-add-btn"), false);
    assert.equal(html.includes("oge-sim-toolbar"), false);

    // Mode Simulation activé : barre dédiée, + Note, crayon et toggle visibles
    const htmlSim = new RenduDashboardMax().rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S3", fullLabel: "2026/2027-INFO-BUT-2-CDV-Semestre 3", isActive: true}],
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        isSimulationMode: true
    });
    assert.ok(htmlSim.includes("oge-sim-toolbar"));
    assert.ok(htmlSim.includes('id="oge-exit-sim-mode"'));
    assert.ok(htmlSim.includes("Quitter la simulation"));
    assert.ok(htmlSim.includes("oge-note-edit-btn"));
    assert.ok(htmlSim.includes('data-action="toggle-note"'));
    assert.ok(htmlSim.includes("oge-res-add-btn"));
    assert.equal(html.includes('id="oge-toggle-radar"'), false);
    assert.equal(html.includes("oge-radar-panel"), false);

    // Bouton labo sans bouton reset avant toute simulation
    const fabInit = rendu.rendreCoucheFlottante(sim, false, null, "", false);
    assert.ok(fabInit.includes('id="oge-fab-add-note"'));
    assert.equal(fabInit.includes("M12 5v14M5 12h14"), false, "L'icône + doit être remplacée par une icône labo");
    assert.equal(fabInit.includes('id="oge-fab-reset-sim"'), false);

    // Après une action de simulation, le bouton reset apparaît au-dessus du bouton labo
    // et la simulation reste visible même si le mode édition/ajout est désactivé
    const notesUE = sim.extraireNotesPourUE(0, ue, false);
    sim.modifierNote({
        id: notesUE[0].id,
        label: "DS",
        originalGrade: notesUE[0].grade,
        currentGrade: notesUE[0].grade,
        isCustom: false
    }, 18, 20);
    const fabAvecSim = rendu.rendreCoucheFlottante(sim, false, null, "", false);
    const idxReset = fabAvecSim.indexOf('id="oge-fab-reset-sim"');
    const idxLabo = fabAvecSim.indexOf('id="oge-fab-add-note"');
    assert.ok(idxReset !== -1 && idxLabo !== -1 && idxReset < idxLabo, "Le bouton reset doit être placé au-dessus du bouton labo");

    const statsSim = sim.calculerStatsGlobales();
    const htmlSimEditionActive = rendu.rendreDashboard({
        simulateur: sim,
        stats: statsSim,
        evalSem,
        ectsResult: null,
        tabs,
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        isSimulationMode: true
    });
    assert.ok(htmlSimEditionActive.includes("Masquer l'édition"));

    const htmlSimMasquee = rendu.rendreDashboard({
        simulateur: sim,
        stats: statsSim,
        evalSem,
        ectsResult: null,
        tabs,
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        isSimulationMode: false
    });
    assert.ok(htmlSimMasquee.includes("18.00"), "La note simulée reste affichée après désactivation du mode édition");
    assert.equal(htmlSimMasquee.includes("oge-note-edit-btn"), false, "Les boutons d'édition sont masqués");
    assert.equal(htmlSimMasquee.includes("oge-res-add-btn"), false, "Les boutons + Note sont masqués");
    assert.equal(htmlSimMasquee.includes("oge-sim-toolbar"), false, "La barre d'outils simulation est masquée");
});

test("RenduDashboardMax : affiche le bandeau de nouvelles notes, les pastilles UE et les boutons Vu (#8)", () => {
    const ccNote = new Note({grade: 15.5, coefficient: 2});
    const resCC = new Ressource(30, [new Section(2, [ccNote], "DS <script>")], "R3.01 Dev");
    const ue = new UE(1, [resCC], 1, "UE 3.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const sem = new Semestre([ue]);

    const sim = new SimulateurNotes(sem, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsGlobales();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(3, [{competence: 1, moyenne: stats.ueAverages[0]}]);
    const notesUE = sim.extraireNotesPourUE(0, ue, false);
    const emp = construireEmpreinteBilan(ue.Name, notesUE[0].resourceName, notesUE[0].sectionName, 15.5, 2);
    const empreintesParNoteId = new Map([[notesUE[0].id, emp]]);
    const empreintesNouvelles = new Set([emp]);

    const html = new RenduDashboardMax().rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S3", fullLabel: "Semestre 3", isActive: true}],
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        nouvellesNotes: [{
            empreinte: emp,
            libelle: "R3.01 · DS <script>",
            matiere: "UE1 · R3.01",
            noteTexte: "15.50/20",
            ueIndex: 0
        }],
        empreintesParNoteId,
        empreintesNouvelles
    });

    assert.ok(html.includes("oge-new-notes-bar"));
    assert.ok(html.includes("Nouvelles notes (1)"));
    assert.ok(html.includes("oge-ue-new-pill"));
    assert.ok(html.includes("+1 nouv."));
    assert.ok(html.includes('data-action="mark-note-seen"'));
    assert.ok(html.includes('data-action="mark-all-notes-seen"'));
    assert.ok(html.includes("Tout marquer comme vu"));
    assert.ok(html.includes("oge-new-badge"));
    assert.equal(html.includes("<script>"), false, "Les libellés de notes doivent être échappés");
});

test("RenduDashboardMax : affiche les tags UE regroupés, le badge Modifiée, data-cles et ueNouvellesCounts multi-UE", () => {
    const noteUe1 = new Note({grade: 16.5, coefficient: 2});
    const noteUe2 = new Note({grade: 16.5, coefficient: 2});
    const ue1 = new UE(1, [new Ressource(30, [new Section(2, [noteUe1], "TP <img/>")], "R3.01 Dev")], 1, "UE 3.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const ue2 = new UE(2, [new Ressource(30, [new Section(2, [noteUe2], "TP <img/>")], "R3.01 Dev")], 1, "UE 3.2 Optimiser", new StrategieCalculPolesBUT(), 60, 40);
    const sem = new Semestre([ue1, ue2]);

    const sim = new SimulateurNotes(sem, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsGlobales();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(3, [
        {competence: 1, moyenne: stats.ueAverages[0]},
        {competence: 2, moyenne: stats.ueAverages[1]}
    ]);
    const notes1 = sim.extraireNotesPourUE(0, ue1, false);
    const emp1 = construireEmpreinteBilan(ue1.Name, notes1[0].resourceName, notes1[0].sectionName, 16.5, 2);

    const html = new RenduDashboardMax().rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S3", fullLabel: "Semestre 3", isActive: true}],
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        nouvellesNotes: [{
            empreinte: emp1,
            libelle: "R3.01 Dev · TP <img/>",
            matiere: "R3.01 Dev",
            noteTexte: "14.00 → 16.50/20",
            ueIndex: 0,
            ues: ["UE3.1", "UE3.2"],
            estModifiee: true,
            clesAcquittement: ["cle-ue1", "cle-ue2"],
            cleMatiere: "r3.01"
        }],
        empreintesParNoteId: new Map([[notes1[0].id, emp1]]),
        empreintesNouvelles: new Set([emp1]),
        ueNouvellesCounts: new Map([[0, 1], [1, 1]])
    });

    assert.ok(html.includes("oge-new-ue-tags"), "Les tags d'UE regroupées doivent être rendus");
    assert.ok(html.includes("UE3.1, UE3.2"), "Les codes UE3.1, UE3.2 doivent apparaître dans .oge-new-ue-tags");
    assert.equal(html.includes("UE3.1 / UE3.2"), false, "Les codes UE ne doivent pas être dupliqués dans le libellé matière");
    assert.ok(html.includes("oge-new-mod-tag"), "Le tag Modifiée doit être affiché");
    assert.ok(html.includes('data-cles="cle-ue1;;cle-ue2"'), "L'attribut data-cles doit contenir toutes les clés d'acquittement");
    const nbPillsUe = (html.match(/\+1 nouv\./g) ?? []).length;
    assert.equal(nbPillsUe, 2, "Les deux cartes UE partageant la matière doivent afficher +1 nouv.");
    assert.equal(html.includes("<img/>"), false, "Les libellés doivent rester échappés");
});

test("RenduDashboardMax : affiche Vous, Promo, Min, Max et Rang pour les semestres passés et masque le doublon en cours", () => {
    const res1 = new Ressource(20, [new Section(1, [new Note({grade: 17.31, coefficient: 1})], "DS <script>")], "R2.01 Dev Web");
    const resSansDetail = new Ressource(15, [], "R2.02 Systèmes");
    const ue = new UE(1, [res1, resSansDetail], 2, "UE 2.1 Réaliser", new StrategieCalculPolesBUT(), 60, 40);
    const sem = new Semestre([ue]);
    const sim = new SimulateurNotes(sem, new StrategieCalculPolesBUT());
    const stats = sim.calculerStatsOfficielles();
    const evalSem = new EvaluateurValidationBUT().evaluerSemestreEnCours(2, [{competence: 1, moyenne: 10.09}]);

    const analyze = new AnalyseurStatistiquesJury();
    const storedFinal: StoredSemester = {
        key: "Semestre 2",
        semester: 2,
        year: "2025–2026",
        state: "final",
        juryDate: null,
        ues: [
            {
                code: "UE2.1",
                sem: 2,
                comp: 1,
                name: "UE 2.1 Réaliser",
                short: "Réaliser",
                coef: 1,
                poleCCCoeff: 60,
                poleSAECoeff: 40,
                saeIndex: 2,
                value: 10.09,
                promo: 9.73,
                statsJury: {vous: 10.09, promo: 9.73, min: 0, max: 15.33, rang: null, estAjustee: true},
                statsPoleCC: {vous: 12.48, promo: 9.99, min: 0, max: 17.43, rang: {position: 30, effectif: 96}},
                statsPoleSAE: null,
                resources: [
                    {
                        name: "R2.01 Dev Web",
                        coef: 20,
                        isSae: false,
                        sections: [],
                        statsJury: {vous: 17.31, promo: 12.5, min: 0, max: 17.94, rang: {position: 7, effectif: 84}}
                    },
                    {
                        name: "R2.02 Systèmes",
                        coef: 15,
                        isSae: false,
                        sections: [],
                        statsJury: {vous: 10.88, promo: 11.03, min: 0, max: 16.88, rang: {position: 49, effectif: 85}}
                    }
                ]
            }
        ],
        average: 10.09,
        promo: 9.73,
        validated: 1,
        total: 1,
        notesCount: 1,
        fetchedAt: "2026-06-30T00:00:00.000Z"
    };
    const syntheseJury = analyze.construireSyntheseSemestre(storedFinal);
    assert.ok(syntheseJury !== null);

    const htmlFinal = new RenduDashboardMax(new RenduStatsJury(analyze)).rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S2", fullLabel: "Semestre 2", isActive: true}],
        activeSemNum: 2,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: null,
        syntheseJury
    });

    assert.ok(htmlFinal.includes("oge-jury-hero-panel"));
    assert.ok(htmlFinal.includes("Bilan officiel du jury"));
    assert.ok(htmlFinal.includes("* Ajusté par le jury"));
    assert.ok(htmlFinal.includes("10.09"));
    assert.ok(htmlFinal.includes("9.73"));
    assert.ok(htmlFinal.includes("15.33"));
    assert.ok(htmlFinal.includes("7/84"));
    assert.ok(htmlFinal.includes("30/96"));
    assert.ok(htmlFinal.includes("49/85"));
    assert.ok(htmlFinal.includes("oge-jury-gauge"));
    assert.ok(htmlFinal.includes("oge-ue-jury-block"));
    assert.ok(htmlFinal.includes("oge-pole-jury-bar"));
    assert.ok(htmlFinal.includes("oge-res-jury-strip"));
    assert.ok(htmlFinal.includes('aria-label="Classement de la matière — 7e sur 84 (Top 9 %)"'), "Les badges de rang doivent exposer un aria-label lisible");
    assert.ok(htmlFinal.includes('class="is-you Green"'), "La légende de la jauge doit refléter la couleur de la note");
    assert.ok(htmlFinal.includes("R2.02 Systèmes"), "Une matière sans notes détaillées mais classée par le jury doit apparaître");
    assert.equal(htmlFinal.includes("<script>"), false, "Les libellés doivent rester échappés");

    // Semestre en cours (syntheseJury = null) : aucun bloc jury rendu
    const htmlEnCours = new RenduDashboardMax().rendreDashboard({
        simulateur: sim,
        stats,
        evalSem,
        ectsResult: null,
        tabs: [{index: 0, label: "S3", fullLabel: "Semestre 3", isActive: true}],
        activeSemNum: 3,
        expandedUEIndex: 0,
        poleViewMode: "all",
        juryDate: "5 Mars 2027",
        syntheseJury: null
    });
    assert.equal(htmlEnCours.includes("oge-jury-hero-panel"), false);
    assert.equal(htmlEnCours.includes("oge-res-jury-strip"), false);
});

test("maxStyle.css : masque le sélecteur de semestres natif en Origin, Basic et Détail Natif quand OgeShell est actif", () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "src/versions/max/styles/maxStyle.css"), "utf8");
    assert.ok(css.includes("body.oge-shell-active.oge-show-raw-tables #mainBilanForm .ui-tabmenu"));
    assert.ok(css.includes("body.oge-shell-active.oge-show-basic-tables #mainBilanForm .ui-tabmenu"));
    assert.ok(css.includes("body.oge-shell-active.oge-details-native #mainFormDetailNote .ui-tabmenu"));
});
