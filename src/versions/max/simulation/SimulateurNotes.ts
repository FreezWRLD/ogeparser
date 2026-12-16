/**
 * Moteur pur de simulation et de calcul de moyennes pour le tableau de bord Max.
 * Ne dépend ni du DOM ni du stockage local (principe S), et dépend uniquement de
 * l'abstraction `IUECalculationStrategy` (principe D).
 *
 * Parcourt les entités `Semestre`, `UE`, `Ressource`, `Section` et `Note` issues
 * de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`, Chrome Web
 * Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Note} from "../../../core/model/elements/Note";
import {Ressource} from "../../../core/model/elements/Ressource";
import {Section} from "../../../core/model/elements/Section";
import {Semestre} from "../../../core/model/elements/Semestre";
import {UE} from "../../../core/model/elements/UE";
import {calculerMoyennePonderee, ElementPondere} from "../../../core/model/math/MoyennePonderee";
import {IUECalculationStrategy} from "../../../core/model/strategies/IUECalculationStrategy";

export interface NoteItem {
    id: string;
    ueIndex: number;
    resIndex: number;
    secIndex: number;
    pole: "ressources" | "sae";
    resourceName: string;
    sectionName: string;
    grade: number | null;
    noteCoeff: number;
    sectionCoeff: number;
    resourceCoeff: number;
    coefficient: number;
    isCustom?: boolean;
    sharedGroupId?: string;
    originalGrade?: number | null;
}

export interface EditingNoteState {
    id: string;
    label: string;
    originalGrade: number | null;
    currentGrade: number | null;
    isCustom: boolean;
    sharedGroupId?: string;
}

export interface StatsSimuleesUE {
    average: number | null;
    ccAverage: number | null;
    saeAverage: number | null;
}

export interface StatsGlobalesSimulees {
    semesterAvg: number | null;
    originalAvg: number | null;
    globalCCAvg: number | null;
    globalSAEAvg: number | null;
    isSimulated: boolean;
    diffSemester: number;
    ueAverages: (number | null)[];
    ccAverages: (number | null)[];
    saeAverages: (number | null)[];
}

export interface ParamsAjoutNote {
    nomRessource: string;
    noteBrute: number;
    bareme: number;
    coefficient: number;
    repliquer: boolean;
    ueIndexCible: number | null;
    ueIndexFallback: number | null;
}

/**
 * Encapsule l'état de simulation granulaire des notes (désactivation, édition,
 * ajout/réplication) et les calculs associés sans dépendance DOM.
 */
export class SimulateurNotes {
    private semestre: Semestre;
    private readonly strategie: IUECalculationStrategy;
    private nomsRessources: string[][] | null;
    private nomsSections: string[][][] | null;

    private readonly disabledNoteIds: Set<string> = new Set<string>();
    private readonly editedNoteGrades: Map<string, number> = new Map<string, number>();
    private customNotes: NoteItem[] = [];
    private customNoteCounter: number = 0;

    /**
     * Crée un simulateur de notes pour un semestre donné.
     *
     * @param semestre Modèle de semestre cible.
     * @param strategie Stratégie de calcul des moyennes d'UE injectée (DIP).
     * @param nomsRessources Noms de ressources issus du cache éventuel.
     * @param nomsSections Noms de sections issus du cache éventuel.
     */
    public constructor(
        semestre: Semestre,
        strategie: IUECalculationStrategy,
        nomsRessources: string[][] | null = null,
        nomsSections: string[][][] | null = null
    ) {
        this.semestre = semestre;
        this.strategie = strategie;
        this.nomsRessources = nomsRessources;
        this.nomsSections = nomsSections;
    }

    /** Modèle de semestre actuellement simulé */
    public get Semestre(): Semestre {
        return this.semestre;
    }

    /** Notes personnalisées ajoutées par l'utilisateur */
    public get NotesPersonnalisees(): readonly NoteItem[] {
        return this.customNotes;
    }

    /** Met à jour le semestre actif et réinitialise optionnellement la simulation */
    public mettreAJourSemestre(
        semestre: Semestre,
        nomsRessources: string[][] | null = null,
        nomsSections: string[][][] | null = null,
        reinitialiser: boolean = true
    ): void {
        if (reinitialiser) {
            this.reinitialiserTout();
        }
        this.semestre = semestre;
        this.nomsRessources = nomsRessources;
        this.nomsSections = nomsSections;
    }

    /** Supprime toutes les modifications, désactivations et notes ajoutées */
    public reinitialiserTout(): void {
        this.disabledNoteIds.clear();
        this.editedNoteGrades.clear();
        this.customNotes = [];
    }

    /** Indique si au moins une simulation est active */
    public estSimule(): boolean {
        return this.disabledNoteIds.size > 0 || this.editedNoteGrades.size > 0 || this.customNotes.length > 0;
    }

    /** Indique si une note donnée est désactivée */
    public estDesactivee(noteId: string): boolean {
        return this.disabledNoteIds.has(noteId);
    }

    /** Indique si une note donnée a été modifiée */
    public estModifiee(noteId: string): boolean {
        return this.editedNoteGrades.has(noteId);
    }

    /** Nombre total de notes (officielles + ajoutées en simulation) */
    public compterNotesPubliees(): number {
        return this.compterNotesOfficielles() + this.customNotes.length;
    }

    /** Nombre de notes officielles extraites d'OGE (hors simulation) */
    public compterNotesOfficielles(): number {
        let count = 0;
        this.semestre.UEList.forEach(ue => {
            ue.Ressources.forEach(res => {
                (res.SubElements as Section[]).forEach(sec => {
                    count += (sec.SubElements as Note[]).length;
                });
            });
        });
        return count;
    }

    /** Supprime le suffixe `(coeff)` d'un nom de ressource */
    public supprimerCoeffFinal(name: string): string {
        return name.replace(/\s*\(\d+(?:[.,]\d+)?\)\s*$/, "").trim();
    }

    /** Normalise une clé de comparaison pour apparier une matière sur plusieurs UE */
    public normaliserCleRessource(name: string): string {
        return this.supprimerCoeffFinal(name).toLowerCase();
    }

    /** Retourne le nom affichable d'une ressource ou SAÉ */
    public obtenirNomRessource(ueIdx: number, resIdx: number, fallback: string): string {
        const cached = this.nomsRessources?.[ueIdx]?.[resIdx];
        if (cached) {
            return cached;
        }
        const res: Ressource | undefined = this.semestre.UEList[ueIdx]?.Ressources[resIdx];
        const nom = res?.Nom?.trim();
        return nom || fallback;
    }

    /** Retourne le nom affichable d'une section d'évaluation */
    public obtenirNomSection(ueIdx: number, resIdx: number, secIdx: number, fallback: string): string {
        const cached = this.nomsSections?.[ueIdx]?.[resIdx]?.[secIdx];
        if (cached) {
            return cached;
        }
        const sec = this.semestre.UEList[ueIdx]?.Ressources[resIdx]?.SubElements[secIdx] as Section | undefined;
        const nom = sec?.Nom?.trim();
        return nom || fallback;
    }

    /** Retourne la liste dédoublonnée de toutes les ressources du semestre */
    public obtenirRessourcesUniques(): string[] {
        const seen = new Set<string>();
        const list: string[] = [];
        this.semestre.UEList.forEach((ueItem, uIdx) => {
            ueItem.Ressources.forEach((_, rIdx) => {
                const rawName = this.obtenirNomRessource(uIdx, rIdx, "");
                const cleanName = this.supprimerCoeffFinal(rawName);
                const key = cleanName.toLowerCase();
                if (cleanName && !seen.has(key)) {
                    seen.add(key);
                    list.push(cleanName);
                }
            });
        });
        return list;
    }

    /**
     * Extrait les notes réelles (et optionnellement simulées) d'une UE en parcourant
     * la hiérarchie issue d'OGE Parser v5.7 d'Helix (`helix7090`).
     */
    public extraireNotesPourUE(ueIndex: number, ue: UE, inclureSimulation: boolean = true): NoteItem[] {
        const notes: NoteItem[] = [];
        const saeCutoff = ue.SAEIndex;

        ue.Ressources.forEach((res, resIdx) => {
            const isSAE = resIdx >= saeCutoff;
            const pole: "ressources" | "sae" = isSAE ? "sae" : "ressources";
            const resName = this.obtenirNomRessource(
                ueIndex,
                resIdx,
                isSAE ? `SAÉ ${resIdx - saeCutoff + 1}` : `R${resIdx + 1}`
            );

            const resCoeff = res.Coefficient > 0 ? res.Coefficient : 1.0;
            const sections = res.SubElements as Section[];
            sections.forEach((sec, secIdx) => {
                const secName = this.obtenirNomSection(ueIndex, resIdx, secIdx, `Éval ${secIdx + 1}`);
                const secCoeff = sec.Coefficient > 0 ? sec.Coefficient : 1.0;
                const noteElements = sec.SubElements as Note[];
                const validNotesTotalCoeff = noteElements.reduce((acc, n) => {
                    const nc = n.Coefficient > 0 ? n.Coefficient : 1.0;
                    return n.Average !== null ? acc + nc : acc;
                }, 0);

                noteElements.forEach((note, noteIdx) => {
                    const id = `ue_${ueIndex}_r_${resIdx}_s_${secIdx}_n_${noteIdx}`;
                    const noteCoeff = note.Coefficient > 0 ? note.Coefficient : 1.0;
                    const effectiveCoeff = validNotesTotalCoeff > 0
                        ? secCoeff * (noteCoeff / validNotesTotalCoeff)
                        : secCoeff;
                    const editedGrade = inclureSimulation ? this.editedNoteGrades.get(id) : undefined;
                    notes.push({
                        id,
                        ueIndex,
                        resIndex: resIdx,
                        secIndex: secIdx,
                        pole,
                        resourceName: resName,
                        sectionName: secName,
                        grade: editedGrade !== undefined ? editedGrade : note.Average,
                        originalGrade: note.Average,
                        noteCoeff,
                        sectionCoeff: secCoeff,
                        resourceCoeff: resCoeff,
                        coefficient: effectiveCoeff,
                        isCustom: false
                    });
                });
            });
        });

        if (!inclureSimulation) {
            return notes;
        }
        const uCustom = this.customNotes.filter(cn => cn.ueIndex === ueIndex);
        return [...notes, ...uCustom];
    }

    /** Calcule la moyenne simulée d'une ressource ou d'un groupe personnalisé */
    public calculerMoyenneRessource(groupNotes: readonly NoteItem[], ue: UE, resIdx: number): number | null {
        if (resIdx >= 0 && ue.Ressources[resIdx]) {
            const sections = ue.Ressources[resIdx].SubElements as Section[];
            const secItems: ElementPondere[] = [];
            sections.forEach((sec, secIdx) => {
                const secNotes = groupNotes.filter(
                    n => !n.isCustom && n.secIndex === secIdx && !this.disabledNoteIds.has(n.id)
                );
                const secAvg = calculerMoyennePonderee(
                    secNotes.map(n => ({moyenne: n.grade, coefficient: n.noteCoeff}))
                );
                if (secAvg !== null) {
                    secItems.push({moyenne: secAvg, coefficient: sec.Coefficient});
                }
            });
            groupNotes
                .filter(n => n.isCustom && !this.disabledNoteIds.has(n.id))
                .forEach(cn => {
                    if (cn.grade !== null && cn.coefficient > 0) {
                        secItems.push({moyenne: cn.grade, coefficient: cn.coefficient});
                    }
                });
            return calculerMoyennePonderee(secItems);
        }

        const enabledCustom = groupNotes.filter(n => !this.disabledNoteIds.has(n.id));
        return calculerMoyennePonderee(
            enabledCustom.map(n => ({moyenne: n.grade, coefficient: n.coefficient}))
        );
    }

    /** Calcule la moyenne d'un sous-groupe de notes actives */
    public calculerMoyenneGroupeNotes(notes: readonly NoteItem[]): number | null {
        const activeNotes = notes.filter(n => !this.disabledNoteIds.has(n.id));
        return calculerMoyennePonderee(
            activeNotes.map(n => ({moyenne: n.grade, coefficient: n.coefficient}))
        );
    }

    /** Calcule la moyenne officielle non simulée d'un sous-groupe de notes */
    public calculerMoyenneGroupeOfficielle(notes: readonly NoteItem[]): number | null {
        return calculerMoyennePonderee(
            notes.map(n => ({moyenne: n.originalGrade ?? n.grade, coefficient: n.coefficient}))
        );
    }

    /**
     * Calcule les moyennes simulées d'une UE et de ses pôles à l'aide de `this.strategie`.
     */
    public calculerStatsUE(ueIndex: number, ue: UE): StatsSimuleesUE {
        const allNotes = this.extraireNotesPourUE(ueIndex, ue);
        const hasModifications = allNotes.some(
            n => this.disabledNoteIds.has(n.id) || this.editedNoteGrades.has(n.id) || n.isCustom
        );

        if (!hasModifications) {
            return {
                average: ue.Average,
                ccAverage: ue.GlobalCCAverage,
                saeAverage: ue.GlobalSAEAverage
            };
        }

        const saeCutoff = ue.SAEIndex;
        const ccResourceItems: ElementPondere[] = [];
        const saeResourceItems: ElementPondere[] = [];

        ue.Ressources.forEach((res, resIdx) => {
            const isSAE = resIdx >= saeCutoff;
            const resNotes = allNotes.filter(n => n.resIndex === resIdx);
            const resAvg = this.calculerMoyenneRessource(resNotes, ue, resIdx);
            if (resAvg !== null) {
                const item: ElementPondere = {moyenne: resAvg, coefficient: res.Coefficient};
                if (isSAE) {
                    saeResourceItems.push(item);
                } else {
                    ccResourceItems.push(item);
                }
            }
        });

        const poleCustomNotes = allNotes.filter(n => n.isCustom && n.resIndex === -1 && !this.disabledNoteIds.has(n.id));
        poleCustomNotes.forEach(cn => {
            if (cn.grade !== null && cn.coefficient > 0) {
                const item: ElementPondere = {moyenne: cn.grade, coefficient: cn.coefficient};
                if (cn.pole === "sae") {
                    saeResourceItems.push(item);
                } else {
                    ccResourceItems.push(item);
                }
            }
        });

        const avgCC = calculerMoyennePonderee(ccResourceItems);
        const avgSAE = calculerMoyennePonderee(saeResourceItems);

        return {
            average: this.strategie.calculerMoyenneUE({
                ressources: [...ccResourceItems, ...saeResourceItems],
                moyenneCC: avgCC,
                moyenneSAE: avgSAE,
                coeffPoleCC: ue.Details.PoleCCCoeff,
                coeffPoleSAE: ue.Details.PoleSAECoeff
            }),
            ccAverage: avgCC,
            saeAverage: avgSAE
        };
    }

    private calculerMoyennesGlobalesPoles(
        ccAverages: readonly (number | null)[],
        saeAverages: readonly (number | null)[]
    ): { globalCCAvg: number | null; globalSAEAvg: number | null } {
        const ccItems: ElementPondere[] = [];
        const saeItems: ElementPondere[] = [];

        this.semestre.UEList.forEach((ue, idx) => {
            const ueCoef = ue.Coefficient > 0 ? ue.Coefficient : 1;
            const rawCC = ue.Details.PoleCCCoeff ?? 60;
            const rawSAE = ue.Details.PoleSAECoeff ?? 40;
            const poleCC = rawCC > 0 ? rawCC : 60;
            const poleSAE = rawSAE > 0 ? rawSAE : 40;
            ccItems.push({moyenne: ccAverages[idx] ?? null, coefficient: ueCoef * poleCC});
            saeItems.push({moyenne: saeAverages[idx] ?? null, coefficient: ueCoef * poleSAE});
        });

        return {
            globalCCAvg: calculerMoyennePonderee(ccItems),
            globalSAEAvg: calculerMoyennePonderee(saeItems)
        };
    }

    /** Calcule les moyennes officielles non modifiées (mode Bilan en lecture seule) */
    public calculerStatsOfficielles(): StatsGlobalesSimulees {
        const originalAvg = this.semestre.Average;
        const ueAverages = this.semestre.UEList.map(ue => ue.Average);
        const ccAverages = this.semestre.UEList.map(ue => ue.GlobalCCAverage);
        const saeAverages = this.semestre.UEList.map(ue => ue.GlobalSAEAverage);
        const {globalCCAvg, globalSAEAvg} = this.calculerMoyennesGlobalesPoles(ccAverages, saeAverages);

        return {
            semesterAvg: originalAvg,
            originalAvg,
            globalCCAvg,
            globalSAEAvg,
            isSimulated: false,
            diffSemester: 0,
            ueAverages,
            ccAverages,
            saeAverages
        };
    }

    /** Calcule les moyennes globales du semestre (réelles et simulées) */
    public calculerStatsGlobales(): StatsGlobalesSimulees {
        const originalAvg = this.semestre.Average;
        const ueStats = this.semestre.UEList.map((ue, idx) => this.calculerStatsUE(idx, ue));
        const ueAverages = ueStats.map(s => s.average);
        const ccAverages = ueStats.map(s => s.ccAverage);
        const saeAverages = ueStats.map(s => s.saeAverage);

        const simItems = this.semestre.UEList.map((ue, idx) => ({
            moyenne: ueAverages[idx],
            coefficient: ue.Coefficient
        }));

        const semesterAvg = calculerMoyennePonderee(simItems);
        const {globalCCAvg, globalSAEAvg} = this.calculerMoyennesGlobalesPoles(ccAverages, saeAverages);
        const isSimulated = this.estSimule();
        const diffSemester = originalAvg !== null && semesterAvg !== null ? semesterAvg - originalAvg : 0;

        return {
            semesterAvg,
            originalAvg,
            globalCCAvg,
            globalSAEAvg,
            isSimulated,
            diffSemester,
            ueAverages,
            ccAverages,
            saeAverages
        };
    }

    /** Active ou désactive une note (ainsi que ses copies répliquées si applicable) */
    public basculerNote(noteId: string): void {
        const customNote = this.customNotes.find(cn => cn.id === noteId);
        const targetIds = customNote?.sharedGroupId
            ? this.customNotes.filter(cn => cn.sharedGroupId === customNote.sharedGroupId).map(cn => cn.id)
            : [noteId];
        const shouldEnable = this.disabledNoteIds.has(noteId);
        targetIds.forEach(id => {
            if (shouldEnable) {
                this.disabledNoteIds.delete(id);
            } else {
                this.disabledNoteIds.add(id);
            }
        });
    }

    /** Modifie la note en simulation (avec remise sur 20 selon le barème saisi) */
    public modifierNote(ed: EditingNoteState, rawGrade: number | null, bareme: number): void {
        if (rawGrade !== null && Number.isFinite(rawGrade) && Number.isFinite(bareme) && bareme > 0) {
            const clampedGrade = Math.min(20, Math.max(0, (rawGrade / bareme) * 20));
            if (ed.isCustom) {
                this.customNotes.forEach(cn => {
                    if (ed.sharedGroupId ? cn.sharedGroupId === ed.sharedGroupId : cn.id === ed.id) {
                        cn.grade = clampedGrade;
                        this.editedNoteGrades.set(cn.id, clampedGrade);
                    }
                });
            } else if (ed.originalGrade !== null && Math.abs(clampedGrade - ed.originalGrade) < 0.005) {
                this.editedNoteGrades.delete(ed.id);
            } else {
                this.editedNoteGrades.set(ed.id, clampedGrade);
            }
        }
    }

    /** Rétablit une note modifiée à sa valeur d'origine */
    public reinitialiserNote(noteId: string): void {
        this.editedNoteGrades.delete(noteId);
    }

    /** Ajoute une note de simulation, avec réplication éventuelle dans les UE partageant la ressource */
    public ajouterNotePersonnalisee(params: ParamsAjoutNote): void {
        const targetResName = params.nomRessource.trim() || "Note Projetée";
        const coeff = Math.min(40, Math.max(0.1, params.coefficient));
        if (!Number.isFinite(params.noteBrute) || !Number.isFinite(params.bareme) || params.bareme <= 0 || !Number.isFinite(coeff) || coeff <= 0) {
            return;
        }

        const clampedGrade = Math.min(20, Math.max(0, (params.noteBrute / params.bareme) * 20));
        const targetKey = this.normaliserCleRessource(targetResName);
        const groupId = `sim_grp_${++this.customNoteCounter}`;
        let matchedCount = 0;

        this.semestre.UEList.forEach((ueItem, uIdx) => {
            const skipForTarget = !params.repliquer && params.ueIndexCible !== null && uIdx !== params.ueIndexCible;
            const skipDuplicate = !params.repliquer && params.ueIndexCible === null && matchedCount > 0;
            if (!skipForTarget && !skipDuplicate) {
                const saeCutoff = ueItem.SAEIndex;
                ueItem.Ressources.forEach((rItem, rIdx) => {
                    const rName = this.obtenirNomRessource(uIdx, rIdx, "");
                    if (this.normaliserCleRessource(rName) === targetKey) {
                        matchedCount++;
                        const rPole: "ressources" | "sae" = rIdx >= saeCutoff ? "sae" : "ressources";
                        this.customNotes.push({
                            id: `${groupId}_ue_${uIdx}_r_${rIdx}`,
                            ueIndex: uIdx,
                            resIndex: rIdx,
                            secIndex: -1,
                            pole: rPole,
                            resourceName: rName,
                            sectionName: "Note Projetée",
                            grade: clampedGrade,
                            noteCoeff: coeff,
                            sectionCoeff: coeff,
                            resourceCoeff: rItem.Coefficient > 0 ? rItem.Coefficient : 1,
                            coefficient: coeff,
                            isCustom: true,
                            sharedGroupId: groupId
                        });
                    }
                });
            }
        });

        if (matchedCount === 0) {
            const targetUeIdx = params.ueIndexFallback ?? 0;
            this.customNotes.push({
                id: `${groupId}_custom`,
                ueIndex: targetUeIdx,
                resIndex: -1,
                secIndex: -1,
                pole: "ressources",
                resourceName: targetResName,
                sectionName: "Note Projetée",
                grade: clampedGrade,
                noteCoeff: coeff,
                sectionCoeff: coeff,
                resourceCoeff: coeff,
                coefficient: coeff,
                isCustom: true,
                sharedGroupId: groupId
            });
        }
    }

    /** Supprime une note ajoutée et ses éventuelles copies liées */
    public supprimerNotePersonnalisee(noteId: string): void {
        const target = this.customNotes.find(cn => cn.id === noteId);
        const groupId = target?.sharedGroupId;
        this.customNotes.forEach(cn => {
            if (groupId ? cn.sharedGroupId === groupId : cn.id === noteId) {
                this.disabledNoteIds.delete(cn.id);
                this.editedNoteGrades.delete(cn.id);
            }
        });
        this.customNotes = this.customNotes.filter(cn =>
            groupId ? cn.sharedGroupId !== groupId : cn.id !== noteId
        );
    }

    /** Génère la synthèse textuelle prête à être copiée dans le presse-papiers */
    public genererTexteSynthese(inclureSimulation: boolean = true): string {
        const stats = inclureSimulation ? this.calculerStatsGlobales() : this.calculerStatsOfficielles();
        const avg = stats.semesterAvg;
        let summary = `Bilan Semestre OGE Parser Max\n`;
        summary += `Moyenne générale : ${avg !== null ? avg.toFixed(2) : "N/A"}/20 ${stats.isSimulated ? `(Simulée : ${stats.diffSemester >= 0 ? `+${stats.diffSemester.toFixed(2)}` : stats.diffSemester.toFixed(2)})` : ""}\n\n`;

        this.semestre.UEList.forEach((ue, i) => {
            const uAvg = stats.ueAverages[i];
            summary += `- ${ue.Name || `UE ${i + 1}`} : ${uAvg !== null ? uAvg.toFixed(2) : "N/A"}/20\n`;
        });

        return summary;
    }
}
