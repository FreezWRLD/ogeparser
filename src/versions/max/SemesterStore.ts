/**
 * Stockage local multi-semestres et reconstruction de modèles pour la vue Parcours.
 * Dépend directement des entités (`Note`, `Ressource`, `Section`, `Semestre`, `UE`),
 * de `StringParser` et des sélecteurs DOM OGE issus de la rétro-ingénierie d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {Note} from "../../core/model/elements/Note";
import {Ressource} from "../../core/model/elements/Ressource";
import {Section} from "../../core/model/elements/Section";
import {Semestre} from "../../core/model/elements/Semestre";
import {UE} from "../../core/model/elements/UE";
import {calculerMoyennePonderee} from "../../core/model/math/MoyennePonderee";
import {StringParser} from "../../core/model/parsing/StringParser";
import {IUECalculationStrategy} from "../../core/model/strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../../core/model/strategies/StrategieCalculPolesBUT";
import {EvaluateurValidationBUT, StatutCompetenceAnnuelle} from "../../core/model/validation/EvaluateurValidationBUT";
import {cleanText, inferCompetencyNumber, simplifyUEName} from "./DomUtils";
import {OgeShell} from "./OgeShell";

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

export interface JourneySlot {
    n: number;
    sem: StoredSemester | null;
    tab: StoredTabInfo | null;
    state: "final" | "ongoing" | "missing" | "future";
}

export interface JourneyCompRow {
    comp: number;
    short: string;
    name: string;
    values: (number | null)[];
}

export interface JourneyYearRow {
    comp: number;
    short: string;
    a: number | null;
    b: number | null;
    rcue: number | null;
    target: number | null;
    floor: number | null;
    statut: StatutCompetenceAnnuelle;
    status: "ok" | "warn" | "bad" | "none";
    blocked: boolean;
    raisonBlocage: string | null;
}

export interface JourneyYear {
    year: number;
    odd: JourneySlot;
    even: JourneySlot;
    rows: JourneyYearRow[];
    verdict: {
        ok: number;
        total: number;
        allAbove8: boolean;
        final: boolean;
        year: boolean;
        passage: boolean;
        aBlocage: boolean;
        resumeStatut: string;
    } | null;
}

export interface JourneyData {
    slots: JourneySlot[];
    comps: JourneyCompRow[];
    years: JourneyYear[];
    overall: (number | null)[];
    promo: (number | null)[];
}

const STORAGE_PREFIX = "oge_semesters_v2:";
const SESSION_SYNC_KEY = "oge_session_bg_synced_v2";
const BILAN_ENDPOINT = "/oge/stylesheets/etu/bilanEtu.xhtml";

function parseNumber(s: string | null | undefined): number | null {
    if (!s) return null;
    const m = s.replace(",", ".").match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
}

export class SemesterStore {
    private static instance: SemesterStore | null = null;
    private cache: Record<string, StoredSemester> = {};
    private tabs: StoredTabInfo[] = [];
    private activeIndex: number = 0;
    private syncing: boolean = false;
    private listeners: Set<() => void> = new Set();
    private readonly strategy: IUECalculationStrategy = new StrategieCalculPolesBUT();
    private readonly evaluateur: EvaluateurValidationBUT = new EvaluateurValidationBUT();

    private constructor() {
        this.loadFromStorage();
    }

    public static get Instance(): SemesterStore {
        return this.instance ?? (this.instance = new SemesterStore());
    }

    public get IsSyncing(): boolean {
        return this.syncing;
    }

    public get Tabs(): StoredTabInfo[] {
        return this.tabs;
    }

    public get ActiveIndex(): number {
        return this.activeIndex;
    }

    public get CachedSemesters(): Record<string, StoredSemester> {
        return this.cache;
    }

    public onChange(fn: () => void): () => void {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    private notify(): void {
        this.listeners.forEach(fn => fn());
    }

    private getStorageKey(): string {
        const slug = OgeShell.StudentName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "etudiant";
        return `${STORAGE_PREFIX}${slug}`;
    }

    private loadFromStorage(): void {
        try {
            const raw = localStorage.getItem(this.getStorageKey());
            if (!raw) return;
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed.sems === "object" && parsed.sems) {
                this.cache = parsed.sems;
            }
            if (parsed && Array.isArray(parsed.tabs)) {
                this.tabs = parsed.tabs;
            }
        } catch {
            // ignore corrupted storage
        }
    }

    private saveToStorage(): void {
        try {
            localStorage.setItem(this.getStorageKey(), JSON.stringify({
                v: 2,
                tabs: this.tabs,
                sems: this.cache
            }));
        } catch {
            // ignore quota errors
        }
    }

    public hasFullDetails(stored: StoredSemester | null | undefined): stored is StoredSemester {
        return Boolean(stored && Array.isArray(stored.ues) && stored.ues.every(u => Array.isArray(u.resources)));
    }

    public getStoredByTabIndex(tabIndex: number): StoredSemester | null {
        const tab = this.tabs[tabIndex];
        if (!tab) return null;
        const stored = this.cache[tab.title];
        return this.hasFullDetails(stored) ? stored : null;
    }

    public readTabsFromRoot(root: ParentNode): {tabs: StoredTabInfo[]; activeIndex: number; tabMenuId: string | null; viewState: string | null} {
        const lis = Array.from(root.querySelectorAll(".ui-tabmenuitem"));
        const tabs: StoredTabInfo[] = [];
        lis.forEach((li, index) => {
            const a = li.querySelector("a");
            const title = cleanText(a?.getAttribute("title") || li.textContent);
            if (!title) return;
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
        const tabMenuId = root.querySelector(".ui-tabmenu")?.getAttribute("id") ?? null;
        const viewState = (root.querySelector('input[name="javax.faces.ViewState"]') as HTMLInputElement | null)?.value ?? null;
        return {tabs, activeIndex: active ? active.index : 0, tabMenuId, viewState};
    }

    /**
     * Parse le formulaire OGE pour extraire les UEs, ressources, sections et notes d'un semestre.
     * Réutilise directement les sélecteurs DOM de `Parser.ts` (`thead > tr > td > div`,
     * `.cell_BUT_RESSOURCE~tr:not(.cell_BUT_SAE)`, filtre `"Pasdenotesaisie"`,
     * `div > span:nth-child(2)`, `sub:last-child`) ainsi que `StringParser` issus d'OGE Parser v5.7
     * d'Helix (`helix7090`) — voir README.md (art. L122-6-1 CPI).
     */
    public parseFormElement(formEl: ParentNode, tabs?: StoredTabInfo[], activeTab?: StoredTabInfo | null): StoredSemester {
        const tables = Array.from(formEl.querySelectorAll("table"));
        const noticeEl = formEl.querySelector(".blocRemarque");
        const juryMatch = noticeEl?.textContent?.replace(/\s+/g, " ").match(/\d{1,2}\s+\S+\s+20\d\d/);
        const juryDate = juryMatch ? juryMatch[0] : (noticeEl ? "5 Mars 2027" : null);

        let hasOfficial = false;
        let notesCount = 0;

        const ues: StoredUE[] = tables.map((table, idx) => {
            const headDiv = table.querySelector("thead > tr > td > div");
            const rawName = (headDiv?.childNodes[0]?.textContent?.replace(/\n */g, "") ?? `UE ${idx + 1}`).trim();
            const ueCoeffRaw = table.querySelector("thead > tr > td > div > span")?.textContent ?? "";
            const ueCoeffParsed = StringParser.ClearCoefficient(ueCoeffRaw);
            const ueCoeff = ueCoeffParsed > 0 ? ueCoeffParsed : 1;

            const codeMatch = rawName.match(/UE\s*(\d+)\s*\.\s*(\d+)/i);
            const semNum = codeMatch ? parseInt(codeMatch[1], 10) : (activeTab?.semester ?? 0);
            const compNum = inferCompetencyNumber(rawName, idx);
            const code = codeMatch ? `UE${semNum}.${compNum}` : `UE${idx + 1}`;

            const poleCCEl = table.querySelector("tbody > tr.cell_BUT_RESSOURCE");
            const poleSaeEl = table.querySelector("tbody > tr.cell_BUT_SAE");
            const poleCCCoeffParsed = StringParser.ClearCoefficient(poleCCEl?.textContent ?? "");
            const poleSAECoeffParsed = StringParser.ClearCoefficient(poleSaeEl?.textContent ?? "");
            const poleCCCoeff = poleCCCoeffParsed > 0 ? poleCCCoeffParsed : 60;
            const poleSAECoeff = poleSAECoeffParsed > 0 ? poleSAECoeffParsed : 40;

            let officialYou: number | null = null;
            let officialPromo: number | null = null;
            const headRow = table.querySelector("thead > tr");
            const hcells = headRow
                ? Array.from(headRow.children).filter(
                    c => (c.tagName === "TD" || c.tagName === "TH") && !c.hasAttribute("data-oge-cell")
                )
                : [];

            hcells.slice(1).forEach(td => {
                const labelEl = td.querySelector("div");
                const label = cleanText(labelEl?.textContent).toLowerCase();
                const rawVal = cleanText(td.textContent).replace(cleanText(labelEl?.textContent), "");
                const val = parseNumber(rawVal.replace("*", ""));
                if (label === "vous" && val != null) {
                    officialYou = val;
                    hasOfficial = true;
                } else if (label === "promo" && val != null) {
                    officialPromo = val;
                }
            });

            const resourceRows = Array.from(table.querySelectorAll(".cell_BUT_RESSOURCE~tr:not(.cell_BUT_SAE)"))
                .filter(tr => tr.textContent?.replace(/\s/g, "") !== "Pasdenotesaisie");

            const saeIdx = poleSaeEl
                ? resourceRows.findIndex(tr => Boolean(poleSaeEl.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_FOLLOWING))
                : -1;
            const effectiveSaeIdx = poleSaeEl ? (saeIdx === -1 ? resourceRows.length : saeIdx) : resourceRows.length;

            const resources: StoredResource[] = resourceRows.map((tr, rIdx) => {
                const isSae = rIdx >= effectiveSaeIdx;
                const labelEl = tr.querySelector("td:first-child > div:first-child")
                    || tr.querySelector("td:first-child");
                const rName = cleanText(labelEl?.textContent) || (isSae ? `SAÉ ${rIdx - effectiveSaeIdx + 1}` : `R${rIdx + 1}`);
                const rCoeffRaw = tr.querySelector("div > span:nth-child(2)")?.textContent ?? "";
                const rCoeff = StringParser.ClearCoefficient(rCoeffRaw);

                const secEls = Array.from(tr.querySelectorAll("div")).filter(d => d.querySelector("sub"));
                const sections: StoredSection[] = secEls.map((secEl, sIdx) => {
                    const rawSecText = secEl.textContent ?? "";
                    const bracketIdx = rawSecText.indexOf("[");
                    const secName = bracketIdx > 0 ? rawSecText.slice(0, bracketIdx).trim() : `Éval ${sIdx + 1}`;
                    const secCoeffRaw = secEl.querySelector("sub:last-child")?.textContent ?? "";
                    const secCoeff = StringParser.ClearCoefficient(secCoeffRaw);
                    const notes = StringParser.GetNotesFromSectionInnerText(rawSecText).map(n => ({
                        grade: n.grade,
                        coefficient: n.coefficient
                    }));
                    notesCount += notes.length;
                    return {
                        name: secName,
                        coef: secCoeff > 0 ? secCoeff : 1,
                        notes
                    };
                });

                return {
                    name: rName,
                    coef: rCoeff > 0 ? rCoeff : 1,
                    isSae,
                    sections
                };
            });

            const ueModel = this.buildUEModel({
                code,
                sem: semNum,
                comp: compNum,
                name: rawName,
                short: simplifyUEName(rawName, idx),
                coef: ueCoeff,
                poleCCCoeff,
                poleSAECoeff,
                saeIndex: poleSaeEl ? effectiveSaeIdx : -1,
                value: null,
                promo: officialPromo,
                resources
            });

            const computed = ueModel.Average !== null ? Math.round((ueModel.Average + 1e-9) * 100) / 100 : null;
            return {
                code,
                sem: semNum,
                comp: compNum,
                name: rawName,
                short: simplifyUEName(rawName, idx),
                coef: ueCoeff,
                poleCCCoeff,
                poleSAECoeff,
                saeIndex: poleSaeEl ? effectiveSaeIdx : -1,
                value: officialYou != null ? officialYou : computed,
                promo: officialPromo,
                resources
            };
        });

        const withVal = ues.filter(u => u.value != null);
        const avg = calculerMoyennePonderee(withVal.map(u => ({moyenne: u.value, coefficient: u.coef})));
        const promoAvg = calculerMoyennePonderee(ues.filter(u => u.promo != null).map(u => ({moyenne: u.promo, coefficient: u.coef})));

        const key = activeTab?.title || `semestre-${ues[0]?.sem || "current"}`;
        return {
            key,
            semester: activeTab?.semester ?? (ues[0]?.sem || null),
            year: activeTab?.year ?? null,
            state: noticeEl || !hasOfficial ? "ongoing" : "final",
            juryDate,
            ues,
            average: avg != null ? Math.round((avg + 1e-9) * 100) / 100 : null,
            promo: promoAvg != null ? Math.round((promoAvg + 1e-9) * 100) / 100 : null,
            validated: withVal.filter(u => (u.value ?? 0) >= 10).length,
            total: ues.length,
            notesCount,
            fetchedAt: new Date().toISOString()
        };
    }

    /** Reconstruit une `UE` via les entités `Ressource`/`Section`/`Note`/`UE` issues d'OGE Parser v5.7 d'Helix (`helix7090`). */
    private buildUEModel(u: StoredUE): UE {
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
        return new UE(u.coef, resModels, u.saeIndex, u.name, this.strategy, u.poleCCCoeff, u.poleSAECoeff);
    }

    /** Reconstruit l'arbre `Semestre` via le modèle métier issu d'OGE Parser v5.7 d'Helix (`helix7090`). */
    public reconstructSemester(stored: StoredSemester): ReconstructedSemester {
        const ueModels = stored.ues.map(u => this.buildUEModel(u));
        const semester = new Semestre(ueModels, this.strategy);
        const resourceNames = stored.ues.map(u => u.resources.map(r => r.name));
        const sectionNames = stored.ues.map(u => u.resources.map(r => r.sections.map(s => s.name)));
        return {
            semester,
            resourceNames,
            sectionNames,
            juryDate: stored.juryDate
        };
    }

    public ingestCurrentDom(parsedSemester?: Semestre): StoredSemester | null {
        const form = document.getElementById("mainBilanForm");
        if (!form) return null;

        const {tabs, activeIndex} = this.readTabsFromRoot(form);
        if (tabs.length > 0) {
            this.tabs = tabs;
            this.activeIndex = activeIndex;
        }

        const activeTab = tabs[activeIndex] ?? tabs[0] ?? null;
        const stored = this.parseFormElement(form, tabs, activeTab);

        // Conserve exactement les moyennes de parsedSemester si fourni
        if (parsedSemester) {
            let count = 0;
            parsedSemester.UEList.forEach((ue, idx) => {
                if (stored.ues[idx] && stored.ues[idx].value == null && ue.Average !== null) {
                    stored.ues[idx].value = Math.round((ue.Average + 1e-9) * 100) / 100;
                }
                ue.Ressources.forEach(r => {
                    (r.SubElements as Section[]).forEach(s => {
                        count += (s.SubElements as Note[]).length;
                    });
                });
            });
            if (count > 0) stored.notesCount = count;
        }

        this.cache[stored.key] = stored;
        this.saveToStorage();
        return stored;
    }

    public static CountSemesterNotes(sem: Semestre): number {
        let count = 0;
        sem.UEList.forEach(ue => {
            ue.Ressources.forEach(res => {
                (res.SubElements as Section[]).forEach(sec => {
                    count += (sec.SubElements as Note[]).length;
                });
            });
        });
        return count;
    }

    /**
     * Synchronisation silencieuse en arrière-plan via fetch JSF partial/ajax.
     * Fonctionne depuis N'IMPORTE QUELLE page d'OGE (home, planning, bilan, etc.)
     * sans jamais déclencher la boîte de dialogue/logo de chargement OGE.
     */
    public async syncSilently(forceAll: boolean = false): Promise<void> {
        if (this.syncing) return;

        const runSync = async (): Promise<void> => {
            if (this.syncing) return;
            this.loadFromStorage();

            // Si déjà synchronisé dans cette session et que tous les onglets complets sont en cache, on ne surcharge pas OGE
            const alreadySessionSynced = (() => {
                try { return sessionStorage.getItem(SESSION_SYNC_KEY) === "1"; } catch { return false; }
            })();

            const needsAnyMissing = this.tabs.length === 0
                || this.tabs.some(t => !this.hasFullDetails(this.cache[t.title]));

            if (!forceAll && alreadySessionSynced && !needsAnyMissing) {
                return;
            }

            this.syncing = true;
            const startedOffBilan = !document.getElementById("mainBilanForm");
            try {
                let formRoot: ParentNode | null = document.getElementById("mainBilanForm");
                let docViewState: string | null = null;

                if (!formRoot) {
                    const res = await fetch(BILAN_ENDPOINT, {credentials: "same-origin"});
                    if (!res.ok) return;
                    const html = await res.text();
                    if (!html.includes("mainBilanForm")) return;
                    const doc = new DOMParser().parseFromString(html, "text/html");
                    formRoot = doc.getElementById("mainBilanForm");
                    docViewState = (doc.querySelector('input[name="javax.faces.ViewState"]') as HTMLInputElement | null)?.value ?? null;
                    if (!formRoot) return;
                }

                const {tabs, activeIndex, tabMenuId, viewState} = this.readTabsFromRoot(formRoot);
                if (tabs.length === 0) return;

                this.tabs = tabs;
                if (!startedOffBilan) {
                    this.activeIndex = activeIndex;
                }

                // Enregistre l'onglet actif retourné par la page
                const activeTab = tabs[activeIndex] ?? tabs[0];
                if (activeTab) {
                    const activeStored = this.parseFormElement(formRoot, tabs, activeTab);
                    this.cache[activeStored.key] = activeStored;
                    this.saveToStorage();
                    this.notify();
                }

                let currentVS = viewState || docViewState;
                if (!tabMenuId || !currentVS) return;

                const postTab = async (tabIdx: number): Promise<{fragDoc: Document; actualTab: StoredTabInfo | null} | null> => {
                    if (!currentVS) return null;
                    const params = new URLSearchParams();
                    params.set("javax.faces.partial.ajax", "true");
                    params.set("javax.faces.source", tabMenuId);
                    params.set("javax.faces.partial.execute", tabMenuId);
                    params.set("javax.faces.partial.render", "mainBilanForm");
                    params.set("mainBilanForm_SUBMIT", "1");
                    params.set("javax.faces.ViewState", currentVS);
                    params.set("i", String(tabIdx));
                    params.set(`${tabMenuId}_menuid`, String(tabIdx));

                    const resp = await fetch(BILAN_ENDPOINT, {
                        method: "POST",
                        credentials: "same-origin",
                        headers: {
                            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                            "Faces-Request": "partial/ajax"
                        },
                        body: params.toString()
                    });

                    if (!resp.ok) return null;
                    const xmlText = await resp.text();
                    const xmlDoc = new DOMParser().parseFromString(xmlText, "text/xml");

                    const nextVS = xmlDoc.querySelector('update[id="javax.faces.ViewState"], update[id*="ViewState"]')?.textContent?.trim();
                    if (nextVS) currentVS = nextVS;

                    const mainUpdate = xmlDoc.querySelector('update[id="mainBilanForm"]')?.textContent;
                    if (!mainUpdate) return null;

                    const fragDoc = new DOMParser().parseFromString(mainUpdate, "text/html");
                    const fragMeta = this.readTabsFromRoot(fragDoc);
                    const actualTab = fragMeta.tabs[fragMeta.activeIndex] ?? null;
                    return {fragDoc, actualTab};
                };

                // Fetch silencieux des autres onglets via JSF partial/ajax
                const otherTabs = tabs.filter(t => t.index !== activeIndex && (forceAll || !this.hasFullDetails(this.cache[t.title])));
                let lastFetchedIndex = activeIndex;

                for (const tab of otherTabs) {
                    let result = await postTab(tab.index);
                    if (result && result.actualTab && result.actualTab.index !== tab.index) {
                        // Enregistre d'abord ce que le serveur a réellement renvoyé, puis retente l'onglet voulu
                        const strayStored = this.parseFormElement(result.fragDoc, tabs, result.actualTab);
                        this.cache[strayStored.key] = strayStored;
                        result = await postTab(tab.index);
                    }
                    if (!result) continue;

                    const resolvedTab = result.actualTab ?? tab;
                    lastFetchedIndex = resolvedTab.index;
                    const parsedTab = this.parseFormElement(result.fragDoc, tabs, resolvedTab);
                    this.cache[parsedTab.key] = parsedTab;
                    this.saveToStorage();
                    this.notify();
                }

                // Restaure l'onglet initial côté serveur afin de ne pas modifier le semestre actif au rechargement
                if (activeTab && lastFetchedIndex !== activeTab.index && currentVS) {
                    await postTab(activeTab.index);
                }

                try {
                    sessionStorage.setItem(SESSION_SYNC_KEY, "1");
                } catch {
                    // ignore
                }
            } catch {
                // Silencieux si réseau indisponible ou session expirée
            } finally {
                this.syncing = false;
                this.notify();
            }
        };

        if (typeof navigator !== "undefined" && navigator.locks?.request) {
            await navigator.locks.request("oge_sync_lock_v2", runSync);
        } else {
            await runSync();
        }
    }

    public computeJourney(overrideActive?: {
        key: string;
        ueAverages: (number | null)[];
        semesterAvg: number | null;
    }): JourneyData {
        const effectiveCache: Record<string, StoredSemester> = {};
        Object.entries(this.cache).forEach(([k, v]) => {
            effectiveCache[k] = v;
        });

        if (overrideActive && effectiveCache[overrideActive.key]) {
            const base = effectiveCache[overrideActive.key];
            effectiveCache[overrideActive.key] = {
                ...base,
                average: overrideActive.semesterAvg !== null ? overrideActive.semesterAvg : base.average,
                ues: base.ues.map((u, idx) => {
                    const simVal = overrideActive.ueAverages[idx];
                    return {
                        ...u,
                        value: simVal != null && Number.isFinite(simVal) ? simVal : u.value
                    };
                })
            };
        }

        const bySem: Record<number, StoredSemester> = {};
        Object.values(effectiveCache).forEach(s => {
            if (!s || !s.semester) return;
            const cur = bySem[s.semester];
            if (!cur || (s.year || "") >= (cur.year || "")) {
                bySem[s.semester] = s;
            }
        });

        const tabBySem: Record<number, StoredTabInfo> = {};
        this.tabs.forEach(t => {
            if (t.semester) tabBySem[t.semester] = t;
        });

        const slots: JourneySlot[] = [];
        for (let n = 1; n <= 6; n++) {
            const sem = bySem[n] ?? null;
            const tab = tabBySem[n] ?? null;
            let state: JourneySlot["state"] = "future";
            if (sem) state = sem.state;
            else if (tab) state = "missing";
            slots.push({n, sem, tab, state});
        }

        const compsMap = new Map<number, JourneyCompRow>();
        slots.forEach(sl => {
            if (!sl.sem) return;
            sl.sem.ues.forEach(ue => {
                let row = compsMap.get(ue.comp);
                if (!row) {
                    row = {
                        comp: ue.comp,
                        short: ue.short,
                        name: ue.name,
                        values: Array(6).fill(null)
                    };
                    compsMap.set(ue.comp, row);
                }
                row.values[sl.n - 1] = ue.value;
            });
        });

        let historiqueBUT1: ReadonlyMap<number, number | null> | undefined;
        const years: JourneyYear[] = [];
        for (let y = 1; y <= 3; y++) {
            const odd = slots[2 * y - 2];
            const even = slots[2 * y - 1];
            if (!odd.sem && !even.sem) {
                years.push({year: y, odd, even, rows: [], verdict: null});
                continue;
            }

            const compSet = new Set<number>();
            [odd, even].forEach(sl => sl.sem?.ues.forEach(u => compSet.add(u.comp)));
            const compList = Array.from(compSet).sort((a, b) => a - b);

            const donneesAnnuees = compList.map(comp => {
                const ua = odd.sem?.ues.find(u => u.comp === comp);
                const ub = even.sem?.ues.find(u => u.comp === comp);
                return {
                    comp,
                    short: (ua || ub)?.short || `C${comp}`,
                    moyenneSemestreImpair: ua?.value ?? null,
                    moyenneSemestrePair: ub?.value ?? null
                };
            });

            const bilan = this.evaluateur.evaluerBilanAnnuel(
                y,
                donneesAnnuees.map(d => ({
                    competence: d.comp,
                    moyenneSemestreImpair: d.moyenneSemestreImpair,
                    moyenneSemestrePair: d.moyenneSemestrePair
                })),
                y === 2 ? historiqueBUT1 : undefined
            );

            if (y === 1) {
                historiqueBUT1 = new Map(bilan.lignes.map(l => [l.competence, l.moyenneRCUE]));
            }

            const rows: JourneyYearRow[] = bilan.lignes.map((ligne, idx) => {
                let status: "ok" | "warn" | "bad" | "none" = "none";
                if (ligne.statut === "validee") status = "ok";
                else if (ligne.statut === "compensable") status = "warn";
                else if (ligne.statut !== "en_attente") status = "bad";

                return {
                    comp: ligne.competence,
                    short: donneesAnnuees[idx].short,
                    a: ligne.moyenneSemestreImpair,
                    b: ligne.moyenneSemestrePair,
                    rcue: ligne.moyenneRCUE,
                    target: ligne.objectifValidation,
                    floor: ligne.plancherEliminatoire,
                    statut: ligne.statut,
                    status,
                    blocked: ligne.bloquee,
                    raisonBlocage: ligne.raisonBlocage
                };
            });

            const verdict: JourneyYear["verdict"] = bilan.complet
                ? {
                    ok: bilan.nombreValidees,
                    total: bilan.nombreTotal,
                    allAbove8: bilan.aucuneSousSeuilEliminatoire,
                    final: odd.state === "final" && even.state === "final",
                    year: bilan.anneeValidee,
                    passage: bilan.passageAutorise,
                    aBlocage: bilan.aBlocage,
                    resumeStatut: bilan.resumeStatut
                }
                : null;

            years.push({year: y, odd, even, rows, verdict});
        }

        return {
            slots,
            comps: Array.from(compsMap.values()).sort((a, b) => a.comp - b.comp),
            years,
            overall: slots.map(sl => sl.sem?.average ?? null),
            promo: slots.map(sl => sl.sem?.promo ?? null)
        };
    }
}
