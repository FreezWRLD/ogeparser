/**
 * Classe abstraite, sélecteurs DOM OGE (`UE_*`, `RESSOURCE_*`, `CC_RESSOURCE_SELECTOR`,
 * `SAE_RESSOURCE_SELECTOR`, `SECTION_*`, `POLE_*`, filtre `"Pasdenotesaisie"`),
 * propriétés (`UECount`, `AreGradesShown`, `Tables`) et méthodes (`GetChild`, `GetRawRessources`)
 * reconstruits directement par rétro-ingénierie depuis `src/Model/LogicLayer/Parsing/Parser.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 *
 * Refactorisation par Joachim (`FreezWRLD`) : injection de la racine DOM (`ParentNode`)
 * et remontée de l'accès aux pôles pour inverser les dépendances entre parseurs.
 */

/** Classe de base abstraite pour les parseurs DOM OGE */
export abstract class Parser {
    // Sélecteurs UE
    protected readonly UE_SELECTOR: string = "thead > tr";
    protected readonly UE_NAME_SELECTOR: string = "thead > tr > td > div";
    protected readonly UE_COEFFICENT_SELECTOR: string = "thead > tr > td > div > span";

    // Sélecteurs Ressources & Pôles
    protected readonly RESSOURCE_COEFFICENT_SELECTOR: string = "div > span:nth-child(2)";
    protected readonly RESSOURCE_AND_POLES_SELECTOR: string = "tbody > tr > td";
    protected readonly RESSOURCE_SELECTOR: string = ".cell_BUT_RESSOURCE~tr:not(.cell_BUT_SAE)";
    protected readonly CC_RESSOURCE_SELECTOR: string = ".cell_BUT_RESSOURCE~tr:not(.cell_BUT_SAE~tr, .cell_BUT_SAE)";
    protected readonly SAE_RESSOURCE_SELECTOR: string = ".cell_BUT_SAE~tr";

    // Sélecteurs Sections & Notes
    protected readonly SECTION_COEFFICENT_SELECTOR: string = "sub:last-child";
    protected readonly SECTION_SELECTOR: string = "div";

    // Sélecteurs Pôles
    protected readonly POLE_ELEMENT_FIRST_SELECTOR: string = "tbody > tr";
    protected readonly POLE_ELEMENT_SECOND_SELECTOR: string = "td span > span";
    protected readonly POLE_CC_INDEX: number = 0;
    protected readonly POLE_SAE_INDEX: number = 1;
    protected readonly MAX_COUNT_WHEN_GRADES_ARE_HIDDEN: number = 1;

    private readonly rootElement: ParentNode;

    /**
     * Initialise le parseur sur une racine DOM donnée (par défaut `document.body`).
     *
     * @param racine Nœud parent contenant les tables OGE à analyser.
     */
    protected constructor(racine?: ParentNode) {
        if (racine) {
            this.rootElement = racine;
        } else if (typeof document !== "undefined" && document.body) {
            this.rootElement = document.body;
        } else {
            this.rootElement = {
                querySelectorAll: () => ([] as unknown as NodeListOf<Element>),
                querySelector: () => null
            } as unknown as ParentNode;
        }
    }

    /** Retourne le nombre d'UE détectées dans la racine DOM */
    public get UECount(): number {
        return this.Tables.length;
    }

    /** Indique si les notes officielles du jury sont déjà affichées */
    public get AreGradesShown(): boolean {
        const firstTable = this.Tables[0];
        if (!firstTable) return false;
        const childCount = firstTable.querySelector(this.UE_SELECTOR)?.childElementCount ?? (this.MAX_COUNT_WHEN_GRADES_ARE_HIDDEN + 1);
        return childCount > this.MAX_COUNT_WHEN_GRADES_ARE_HIDDEN;
    }

    /** Tables des UE */
    public get Tables(): HTMLElement[] {
        if (!this.Root || typeof this.Root.querySelectorAll !== "function") return [];
        return Array.from(this.Root.querySelectorAll("table"));
    }

    protected get Root(): ParentNode {
        return this.rootElement;
    }

    /**
     * Parcourt les enfants d'un élément selon une suite d'indices.
     *
     * @param htmlElement Élément HTML de départ.
     * @param pathToChild Liste ordonnée d'indices d'enfants à descendre.
     * @returns Élément HTML cible.
     */
    public static GetChild(htmlElement: HTMLElement, pathToChild: number[]): HTMLElement {
        let element: HTMLElement = htmlElement;
        pathToChild.forEach(degree => {
            if (!element || degree < 0 || element.childElementCount <= degree) {
                throw new Error("ChildNotFound");
            }
            element = element.children[degree] as HTMLElement;
        });
        return element;
    }

    /** Retourne la ligne du pôle Ressources (contrôle continu) d'une UE */
    public GetPoleCCElement(ue: number): HTMLElement | null {
        return (this.Tables[ue]?.querySelector("tbody > tr.cell_BUT_RESSOURCE") as HTMLElement | null)
            ?? this.GetPoleElements(ue)[this.POLE_CC_INDEX]
            ?? null;
    }

    /** Retourne la ligne du pôle SAÉ d'une UE */
    public GetPoleSaeElement(ue: number): HTMLElement | null {
        return (this.Tables[ue]?.querySelector("tbody > tr.cell_BUT_SAE") as HTMLElement | null)
            ?? this.GetPoleElements(ue)[this.POLE_SAE_INDEX]
            ?? null;
    }

    /** Retourne les lignes de pôles détectées dans une table d'UE */
    public GetPoleElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.POLE_ELEMENT_FIRST_SELECTOR)
            .filter(element => element.querySelector(this.POLE_ELEMENT_SECOND_SELECTOR));
    }

    protected GetRawRessources(ue: number, selector: string = this.RESSOURCE_SELECTOR): HTMLElement[] {
        const table = this.Tables[ue];
        if (!table) return [];
        return Array.from(table.querySelectorAll(selector) ?? [])
            .filter(p => p.textContent?.replace(/\s/g, "") !== "Pasdenotesaisie") as HTMLElement[];
    }
}
