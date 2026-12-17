/**
 * Analyseur HTML et reconstructeur de modèles de semestres pour la vue Max.
 * Dépend directement de `GradeParser`, de `StringParser` et des entités (`Note`,
 * `Ressource`, `Section`, `Semestre`, `UE`) issus de la rétro-ingénierie d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {Note} from "../../../core/model/elements/Note";
import {Ressource} from "../../../core/model/elements/Ressource";
import {Section} from "../../../core/model/elements/Section";
import {Semestre} from "../../../core/model/elements/Semestre";
import {UE} from "../../../core/model/elements/UE";
import {calculerMoyennePonderee} from "../../../core/model/math/MoyennePonderee";
import {GradeParser} from "../../../core/model/parsing/GradeParser";
import {IUECalculationStrategy} from "../../../core/model/strategies/IUECalculationStrategy";
import {cleanText, inferCompetencyNumber, simplifyUEName} from "../DomUtils";
import {
    AnalyseurStatistiquesJury,
    IAnalyseurStatistiquesJury,
    StatsOfficiellesLigne
} from "./StatistiquesJury";

export type {StatsOfficiellesLigne} from "./StatistiquesJury";

export interface StoredTabInfo {
    index: number;
    title: string;
    year: string | null;
    semester: number | null;
    active: boolean;
}

export interface StoredNote {
    grade: number;
    coefficient: number;
}

export interface StoredSection {
    name: string;
    coef: number;
    notes: StoredNote[];
}

export interface StoredResource {
    name: string;
    coef: number;
    isSae: boolean;
    sections: StoredSection[];
    statsJury?: StatsOfficiellesLigne | null;
}

export interface StoredUE {
    code: string;
    sem: number;
    comp: number;
    name: string;
    short: string;
    coef: number;
    poleCCCoeff: number;
    poleSAECoeff: number;
    saeIndex: number;
    value: number | null;
    promo: number | null;
    statsJury?: StatsOfficiellesLigne | null;
    statsPoleCC?: StatsOfficiellesLigne | null;
    statsPoleSAE?: StatsOfficiellesLigne | null;
    resources: StoredResource[];
}

export interface StoredSemester {
    key: string;
    semester: number | null;
    year: string | null;
    state: "ongoing" | "final";
    juryDate: string | null;
    ues: StoredUE[];
    average: number | null;
    promo: number | null;
    validated: number;
    total: number;
    notesCount: number;
    fetchedAt: string;
}

export interface ReconstructedSemester {
    semester: Semestre;
    resourceNames: string[][];
    sectionNames: string[][][];
    juryDate: string | null;
}

export interface MetadonneesOnglets {
    tabs: StoredTabInfo[];
    activeIndex: number;
    tabMenuId: string | null;
    viewState: string | null;
}

/**
 * Service responsable du parsing HTML d'un bilan de notes OGE et de la
 * reconstruction des modèles objets `Semestre` / `UE` (principe S).
 */
export class ParseurBilanHtml {
    private readonly strategie: IUECalculationStrategy;
    private readonly analyseurJury: IAnalyseurStatistiquesJury;

    /**
     * Initialise le parseur de bilan avec ses dépendances injectées (DIP).
     *
     * @param strategie Stratégie de calcul des moyennes d'UE.
     * @param analyseurJury Analyseur des statistiques officielles publiées après jury.
     */
    public constructor(
        strategie: IUECalculationStrategy,
        analyseurJury: IAnalyseurStatistiquesJury = new AnalyseurStatistiquesJury()
    ) {
        this.strategie = strategie;
        this.analyseurJury = analyseurJury;
    }

    /**
     * Extrait les onglets de semestres et le ViewState JSF depuis une racine DOM OGE.
     *
     * @param racine Nœud racine contenant le menu d'onglets PrimeFaces.
     */
    public lireOnglets(racine: ParentNode): MetadonneesOnglets {
        const lis = Array.from(racine.querySelectorAll(".ui-tabmenuitem"));
        const tabs: StoredTabInfo[] = [];
        lis.forEach((li, index) => {
            const a = li.querySelector("a");
            const title = cleanText(a?.getAttribute("data-oge-full-label") || a?.getAttribute("title") || li.textContent);
            if (!title) {
                return;
            }
            const yMatch = title.match(/(\d{4})\s*\/\s*(\d{4})/);
            const sMatch = title.match(/Semestre\s*(\d+)/i);
            tabs.push({
                index,
                title,
                year: yMatch ? `${yMatch[1]}–${yMatch[2]}` : null,
                semester: sMatch ? parseInt(sMatch[1], 10) : null,
                active: li.classList.contains("ui-state-active")
            });
        });

        const active = tabs.find(t => t.active) ?? tabs[0];
        const tabMenuId = racine.querySelector(".ui-tabmenu")?.getAttribute("id") ?? null;
        const viewState = (racine.querySelector('input[name="javax.faces.ViewState"]') as HTMLInputElement | null)?.value ?? null;
        return {tabs, activeIndex: active ? active.index : 0, tabMenuId, viewState};
    }

    /**
     * Parse un formulaire OGE (`#mainBilanForm` ou fragment AJAX) en réutilisant
     * `GradeParser` d'OGE Parser v5.7 (`helix7090`) pour extraire UE, ressources,
     * sections et notes sans dupliquer les sélecteurs du cœur.
     *
     * @param formEl Élément formulaire ou fragment DOM du bilan.
     * @param activeTab Métadonnées éventuelles de l'onglet actif correspondant.
     */
    public parserFormulaireBilan(formEl: ParentNode, activeTab?: StoredTabInfo | null): StoredSemester {
        const parser = new GradeParser(formEl);
        const tables = parser.Tables;
        const noticeEl = formEl.querySelector(".blocRemarque");
        const juryMatch = noticeEl?.textContent?.replace(/\s+/g, " ").match(/\d{1,2}\s+\S+\s+20\d\d/);
        const juryDate = juryMatch ? juryMatch[0] : (noticeEl ? "5 Mars 2027" : null);

        let hasOfficial = false;
        let notesCount = 0;

        const ues: StoredUE[] = tables.map((table, idx) => {
            const rawName = cleanText(parser.UEName(idx)) || `UE ${idx + 1}`;
            const ueCoeff = parser.UECoefficient(idx);

            const codeMatch = rawName.match(/UE\s*(\d+)\s*\.\s*(\d+)/i);
            const semNum = codeMatch ? parseInt(codeMatch[1], 10) : (activeTab?.semester ?? 0);
            const compNum = inferCompetencyNumber(rawName, idx);
            const code = codeMatch ? `UE${semNum}.${compNum}` : `UE${idx + 1}`;

            const poleCCCoeff = parser.PoleCCCoefficient(idx);
            const poleSAECoeff = parser.PoleSAECoefficient(idx);
            const saeIdx = parser.SaeIndex(idx);

            const headRow = table.querySelector("thead > tr");
            const hcells = headRow
                ? Array.from(headRow.children).filter(
                    c => (c.tagName === "TD" || c.tagName === "TH") && !c.hasAttribute("data-oge-cell")
                )
                : [];

            const cellulesStatsEntete = hcells.slice(1);
            const ordreColonnes = this.analyseurJury.lireOrdreColonnes(cellulesStatsEntete);
            const statsUE = this.analyseurJury.parserStatsEnteteUE(cellulesStatsEntete, ordreColonnes);
            const officialYou = statsUE?.vous ?? null;
            const officialPromo = statsUE?.promo ?? null;
            if (officialYou !== null) {
                hasOfficial = true;
            }

            const statsPoleCC = this.analyseurJury.parserStatsLigne(parser.GetPoleCCElement(idx), ordreColonnes);
            const statsPoleSAE = this.analyseurJury.parserStatsLigne(parser.GetPoleSaeElement(idx), ordreColonnes);

            const resCount = parser.RessourceCount(idx);
            const resources: StoredResource[] = [];

            for (let rIdx = 0; rIdx < resCount; rIdx++) {
                const isSae = saeIdx !== -1 && rIdx >= saeIdx;
                const fallbackResName = isSae
                    ? `SAÉ ${rIdx - saeIdx + 1}`
                    : `R${rIdx + 1}`;
                const rName = parser.RessourceName(idx, rIdx) || fallbackResName;
                const rCoeffParsed = parser.RessourceCoefficient(idx, rIdx);
                const rCoeff = Number.isFinite(rCoeffParsed) && rCoeffParsed >= 0 ? rCoeffParsed : 0;

                const secCount = parser.SectionCount(idx, rIdx);
                const sections: StoredSection[] = [];
                for (let sIdx = 0; sIdx < secCount; sIdx++) {
                    const secName = parser.SectionName(idx, rIdx, sIdx) || `Éval ${sIdx + 1}`;
                    const secCoeffParsed = parser.SectionCoefficient(idx, rIdx, sIdx);
                    const notes = parser.GetGrades(idx, rIdx, sIdx).map(n => ({
                        grade: n.grade,
                        coefficient: n.coefficient
                    }));
                    notesCount += notes.length;
                    sections.push({
                        name: secName,
                        coef: Number.isFinite(secCoeffParsed) && secCoeffParsed >= 0 ? secCoeffParsed : 0,
                        notes
                    });
                }

                const statsRes = this.analyseurJury.parserStatsLigne(
                    parser.GetRessourceElement(idx, rIdx),
                    ordreColonnes
                );

                resources.push({
                    name: rName,
                    coef: rCoeff,
                    isSae,
                    sections,
                    statsJury: statsRes
                });
            }

            const ueBase: StoredUE = {
                code,
                sem: semNum,
                comp: compNum,
                name: rawName,
                short: simplifyUEName(rawName, idx),
                coef: ueCoeff,
                poleCCCoeff,
                poleSAECoeff,
                saeIndex: saeIdx,
                value: null,
                promo: officialPromo,
                statsJury: statsUE,
                statsPoleCC,
                statsPoleSAE,
                resources
            };

            const ueModel = this.construireModeleUE(ueBase);
            const computed = ueModel.Average !== null ? Math.round((ueModel.Average + 1e-9) * 100) / 100 : null;
            return {
                ...ueBase,
                value: officialYou !== null ? officialYou : computed
            };
        });

        const withVal = ues.filter(u => u.value !== null);
        const avg = calculerMoyennePonderee(withVal.map(u => ({moyenne: u.value, coefficient: u.coef})));
        const promoAvg = calculerMoyennePonderee(ues.filter(u => u.promo !== null).map(u => ({moyenne: u.promo, coefficient: u.coef})));

        const key = activeTab?.title || `semestre-${ues[0]?.sem || "current"}`;
        return {
            key,
            semester: activeTab?.semester ?? (ues[0]?.sem || null),
            year: activeTab?.year ?? null,
            state: noticeEl || !hasOfficial ? "ongoing" : "final",
            juryDate,
            ues,
            average: avg !== null ? Math.round((avg + 1e-9) * 100) / 100 : null,
            promo: promoAvg !== null ? Math.round((promoAvg + 1e-9) * 100) / 100 : null,
            validated: withVal.filter(u => (u.value ?? 0) >= 10).length,
            total: ues.length,
            notesCount,
            fetchedAt: new Date().toISOString()
        };
    }

    /**
     * Reconstruit une `UE` via les entités `Ressource`/`Section`/`Note`/`UE`
     * issues d'OGE Parser v5.7 d'Helix (`helix7090`).
     *
     * @param u Données persistées de l'UE.
     */
    public construireModeleUE(u: StoredUE): UE {
        const resModels = u.resources.map(r =>
            new Ressource(
                r.coef,
                r.sections.map(sec =>
                    new Section(
                        sec.coef,
                        sec.notes.map(n => new Note({grade: n.grade, coefficient: n.coefficient})),
                        sec.name
                    )
                ),
                r.name
            )
        );
        return new UE(u.coef, resModels, u.saeIndex, u.name, this.strategie, u.poleCCCoeff, u.poleSAECoeff);
    }

    /**
     * Reconstruit l'arbre `Semestre` complet depuis une entrée du cache local.
     *
     * @param stored Semestre persisté.
     */
    public reconstruireSemestre(stored: StoredSemester): ReconstructedSemester {
        const ueModels = stored.ues.map(u => this.construireModeleUE(u));
        const semester = new Semestre(ueModels, this.strategie);
        const resourceNames = stored.ues.map(u => u.resources.map(r => r.name));
        const sectionNames = stored.ues.map(u => u.resources.map(r => r.sections.map(s => s.name)));
        return {
            semester,
            resourceNames,
            sectionNames,
            juryDate: stored.juryDate
        };
    }
}
