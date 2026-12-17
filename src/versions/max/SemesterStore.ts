/**
 * Coordinateur du cache local et de la synchronisation multi-semestres pour la vue Max.
 * Délègue le parsing HTML à `ParseurBilanHtml`, les échanges réseau à `ClientAjaxOge`,
 * le calcul du parcours à `CalculateurParcours` et la persistance à `IPreferencesStockage` (SRP & DIP).
 * Dépend indirectement des entités `Semestre`/`Section`/`Note` issues d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {Section} from "../../core/model/elements/Section";
import {Note} from "../../core/model/elements/Note";
import {Semestre} from "../../core/model/elements/Semestre";
import {CLES_STOCKAGE, IPreferencesStockage} from "./storage/PreferencesStockage";
import {
    MetadonneesOnglets,
    ParseurBilanHtml,
    ReconstructedSemester,
    StoredNote,
    StoredResource,
    StoredSection,
    StoredSemester,
    StoredTabInfo,
    StoredUE
} from "./services/ParseurBilanHtml";
import {ClientAjaxOge} from "./services/ClientAjaxOge";
import {
    CalculateurParcours,
    JourneyCompRow,
    JourneyData,
    JourneySlot,
    JourneyYear,
    JourneyYearRow,
    SurchargeSemestreActif
} from "./services/CalculateurParcours";
import {SuiviNouvellesNotes} from "./services/SuiviNouvellesNotes";

export type {
    StoredTabInfo,
    StoredNote,
    StoredSection,
    StoredResource,
    StoredUE,
    StoredSemester,
    ReconstructedSemester,
    JourneySlot,
    JourneyCompRow,
    JourneyYearRow,
    JourneyYear,
    JourneyData,
    SurchargeSemestreActif
};

interface CacheSemestresPersiste {
    v?: number;
    tabs?: StoredTabInfo[];
    sems?: Record<string, StoredSemester>;
}

/**
 * Gère le cache multi-semestres en mémoire et sur stockage local, ainsi que
 * la synchronisation silencieuse des onglets OGE en arrière-plan.
 */
export class SemesterStore {
    private cache: Record<string, StoredSemester> = {};
    private tabs: StoredTabInfo[] = [];
    private activeIndex: number = 0;
    private syncing: boolean = false;
    private activePageChecked: boolean = false;
    private readonly listeners: Set<() => void> = new Set();

    private readonly parseurBilan: ParseurBilanHtml;
    private readonly clientAjax: ClientAjaxOge;
    private readonly calculateurParcours: CalculateurParcours;
    private readonly stockage: IPreferencesStockage;
    private readonly obtenirNomEtudiant: () => string;
    private readonly suiviNotes?: SuiviNouvellesNotes;

    /**
     * Crée un gestionnaire de semestres avec toutes ses dépendances injectées (sans singleton).
     *
     * @param parseurBilan Analyseur HTML du formulaire de bilan.
     * @param clientAjax Client JSF `partial/ajax` pour le chargement des onglets.
     * @param calculateurParcours Calculateur des synthèses de parcours et validations BUT.
     * @param stockage Couche de persistance locale et de session.
     * @param obtenirNomEtudiant Fournisseur du nom de l'étudiant pour isoler le cache local.
     * @param suiviNotes Service optionnel de suivi des nouvelles notes alimenté à chaque mise à jour du cache.
     */
    public constructor(
        parseurBilan: ParseurBilanHtml,
        clientAjax: ClientAjaxOge,
        calculateurParcours: CalculateurParcours,
        stockage: IPreferencesStockage,
        obtenirNomEtudiant: () => string,
        suiviNotes?: SuiviNouvellesNotes
    ) {
        this.parseurBilan = parseurBilan;
        this.clientAjax = clientAjax;
        this.calculateurParcours = calculateurParcours;
        this.stockage = stockage;
        this.obtenirNomEtudiant = obtenirNomEtudiant;
        this.suiviNotes = suiviNotes;
        this.loadFromStorage();
    }

    /** Indique si une synchronisation asynchrone est en cours */
    public get IsSyncing(): boolean {
        return this.syncing;
    }

    /** Liste des onglets OGE détectés */
    public get Tabs(): StoredTabInfo[] {
        return this.tabs;
    }

    /** Index de l'onglet actif */
    public get ActiveIndex(): number {
        return this.activeIndex;
    }

    /** Semestres actuellement en cache, indexés par titre d'onglet */
    public get CachedSemesters(): Record<string, StoredSemester> {
        return this.cache;
    }

    /** Abonne un observateur aux mises à jour du store */
    public onChange(fn: () => void): () => void {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    private notify(): void {
        this.listeners.forEach(fn => fn());
    }

    private getStorageKey(): string {
        const slug = this.obtenirNomEtudiant().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "etudiant";
        return `${CLES_STOCKAGE.cacheSemestresPrefix}${slug}`;
    }

    private loadFromStorage(): void {
        const parsed = this.stockage.lireJson<CacheSemestresPersiste>(this.getStorageKey());
        if (parsed && typeof parsed.sems === "object" && parsed.sems) {
            this.cache = parsed.sems;
        }
        if (parsed && Array.isArray(parsed.tabs)) {
            this.tabs = parsed.tabs;
        }
    }

    private saveToStorage(): void {
        this.stockage.ecrireJson(this.getStorageKey(), {
            v: 4,
            tabs: this.tabs,
            sems: this.cache
        });
    }

    /** Vérifie qu'un semestre en cache contient bien le détail complet de ses ressources et stats jury */
    public hasFullDetails(stored: StoredSemester | null | undefined): stored is StoredSemester {
        return Boolean(
            stored
            && Array.isArray(stored.ues)
            && stored.ues.every(u => Array.isArray(u.resources))
            && (stored.state !== "final" || stored.ues.length === 0 || stored.ues.some(u => u.statsJury !== undefined))
        );
    }

    /** Retourne le semestre détaillé en cache correspondant à un index d'onglet */
    public getStoredByTabIndex(tabIndex: number): StoredSemester | null {
        const tab = this.tabs[tabIndex];
        if (!tab) {
            return null;
        }
        const stored = this.cache[tab.title];
        return this.hasFullDetails(stored) ? stored : null;
    }

    /** Lit les onglets OGE et le ViewState depuis une racine DOM */
    public readTabsFromRoot(root: ParentNode): MetadonneesOnglets {
        return this.parseurBilan.lireOnglets(root);
    }

    /** Reconstruit l'arbre `Semestre` complet depuis une entrée du cache */
    public reconstructSemester(stored: StoredSemester): ReconstructedSemester {
        return this.parseurBilan.reconstruireSemestre(stored);
    }

    /** Extrait et met en cache le semestre actuellement affiché dans le DOM de `bilanEtu.xhtml` */
    public ingestCurrentDom(parsedSemester?: Semestre): StoredSemester | null {
        const form = document.getElementById("mainBilanForm");
        if (!form) {
            return null;
        }

        const {tabs, activeIndex} = this.parseurBilan.lireOnglets(form);
        if (tabs.length > 0) {
            this.tabs = tabs;
            this.activeIndex = activeIndex;
        }

        const activeTab = tabs[activeIndex] ?? tabs[0] ?? null;
        const stored = this.parseurBilan.parserFormulaireBilan(form, activeTab);

        // Conserve exactement les moyennes de parsedSemester si fourni
        if (parsedSemester) {
            let count = 0;
            parsedSemester.UEList.forEach((ue, idx) => {
                if (stored.ues[idx] && stored.ues[idx].value === null && ue.Average !== null) {
                    stored.ues[idx].value = Math.round((ue.Average + 1e-9) * 100) / 100;
                }
                ue.Ressources.forEach(r => {
                    (r.SubElements as Section[]).forEach(s => {
                        count += (s.SubElements as Note[]).length;
                    });
                });
            });
            if (count > 0) {
                stored.notesCount = count;
            }
        }

        this.stockerSemestre(stored);
        this.saveToStorage();
        return stored;
    }

    /** Enregistre un semestre en cache tout en détectant les nouvelles notes par comparaison */
    private stockerSemestre(stored: StoredSemester): void {
        const precedent = this.cache[stored.key];
        this.cache[stored.key] = stored;
        this.suiviNotes?.enregistrerComparaisonSemestres(stored.key, precedent, stored);
    }

    /** Compte le nombre total de notes individuelles portées par un `Semestre` */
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
     * Fonctionne depuis n'importe quelle page OGE sans déclencher le loader natif.
     *
     * @param forceAll Force la récupération même si tous les onglets sont déjà en cache.
     */
    public async syncSilently(forceAll: boolean = false): Promise<void> {
        if (this.syncing) {
            return;
        }

        const runSync = async (): Promise<void> => {
            if (this.syncing) {
                return;
            }
            this.loadFromStorage();

            const alreadySessionSynced = this.stockage.lireSession(CLES_STOCKAGE.syncSession) === "1";
            const needsAnyMissing = this.tabs.length === 0
                || this.tabs.some(t => !this.hasFullDetails(this.cache[t.title]));
            const startedOffBilan = !document.getElementById("mainBilanForm");
            const isQuickActiveCheck = !forceAll && alreadySessionSynced && !needsAnyMissing;

            if (isQuickActiveCheck && (!startedOffBilan || this.activePageChecked)) {
                return;
            }

            this.syncing = true;
            try {
                let formRoot: ParentNode | null = document.getElementById("mainBilanForm");
                let docViewState: string | null = null;

                if (!formRoot) {
                    const initial = await this.clientAjax.chargerFormulaireInitial();
                    if (!initial) {
                        return;
                    }
                    formRoot = initial.formRoot;
                    docViewState = initial.viewState;
                }

                const {tabs, activeIndex, tabMenuId, viewState} = this.parseurBilan.lireOnglets(formRoot);
                if (tabs.length === 0) {
                    return;
                }

                this.tabs = tabs;
                if (!startedOffBilan) {
                    this.activeIndex = activeIndex;
                }

                const activeTab = tabs[activeIndex] ?? tabs[0];
                if (activeTab) {
                    const activeStored = this.parseurBilan.parserFormulaireBilan(formRoot, activeTab);
                    this.stockerSemestre(activeStored);
                    this.saveToStorage();
                    this.notify();
                }

                if (startedOffBilan) {
                    this.activePageChecked = true;
                }

                if (isQuickActiveCheck) {
                    return;
                }

                let currentVS = viewState || docViewState;
                if (!tabMenuId || !currentVS) {
                    return;
                }

                const postTab = async (tabIdx: number): Promise<{fragDoc: Document; actualTab: StoredTabInfo | null} | null> => {
                    if (!currentVS) {
                        return null;
                    }
                    const resp = await this.clientAjax.chargerOnglet(tabMenuId, tabIdx, currentVS);
                    if (!resp) {
                        return null;
                    }
                    if (resp.nextViewState) {
                        currentVS = resp.nextViewState;
                    }
                    const fragMeta = this.parseurBilan.lireOnglets(resp.fragDoc);
                    const actualTab = fragMeta.tabs[fragMeta.activeIndex] ?? null;
                    return {fragDoc: resp.fragDoc, actualTab};
                };

                const otherTabs = tabs.filter(t => t.index !== activeIndex && (forceAll || !this.hasFullDetails(this.cache[t.title])));
                let lastFetchedIndex = activeIndex;

                for (const tab of otherTabs) {
                    let result = await postTab(tab.index);
                    if (result && result.actualTab && result.actualTab.index !== tab.index) {
                        const strayStored = this.parseurBilan.parserFormulaireBilan(result.fragDoc, result.actualTab);
                        this.stockerSemestre(strayStored);
                        result = await postTab(tab.index);
                    }
                    if (!result) {
                        continue;
                    }

                    const resolvedTab = result.actualTab ?? tab;
                    lastFetchedIndex = resolvedTab.index;
                    const parsedTab = this.parseurBilan.parserFormulaireBilan(result.fragDoc, resolvedTab);
                    this.stockerSemestre(parsedTab);
                    this.saveToStorage();
                    this.notify();
                }

                // Restaure l'onglet initial côté serveur afin de ne pas altérer l'état de session OGE
                if (activeTab && lastFetchedIndex !== activeTab.index && currentVS) {
                    await postTab(activeTab.index);
                }

                this.stockage.ecrireSession(CLES_STOCKAGE.syncSession, "1");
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

    /** Calcule les statistiques complètes du parcours BUT sur l'ensemble des semestres disponibles */
    public computeJourney(overrideActive?: SurchargeSemestreActif): JourneyData {
        return this.calculateurParcours.calculerParcours(this.cache, this.tabs, overrideActive);
    }
}
