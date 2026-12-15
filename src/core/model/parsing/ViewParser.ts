/**
 * Singleton et accesseurs DOM bindés (`GetUEElement`, `GetPoleCCElement`, `GetPoleSaeElement`,
 * `GetCCGradeElements`, `GetSAEGradeElements`, `GetPoleElements`) reconstruits par rétro-ingénierie
 * depuis `src/Model/LogicLayer/Parsing/ViewParser.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Ajouts par Joachim (`FreezWRLD`) : `Reset()` et sélecteurs directs `.cell_BUT_RESSOURCE` / `.cell_BUT_SAE`.
 */
import {Parser} from "./Parser";

/**
 * Accès aux éléments du DOM pour l'affichage et l'insertion des moyennes
 */
export class ViewParser extends Parser {
    private static instance: ViewParser;

    private constructor() {
        super();
        this.GetUEElement = this.GetUEElement.bind(this);
        this.GetPoleCCElement = this.GetPoleCCElement.bind(this);
        this.GetPoleSaeElement = this.GetPoleSaeElement.bind(this);
        this.GetCCGradeElements = this.GetCCGradeElements.bind(this);
        this.GetSAEGradeElements = this.GetSAEGradeElements.bind(this);
    }

    public static get Instance(): ViewParser {
        return this.instance || (this.instance = new this());
    }

    public static Reset(): void {
        this.instance = new this();
    }

    public GetUEElement(ue: number): HTMLElement {
        return this.Tables[ue]?.querySelector(this.UE_SELECTOR) as HTMLElement;
    }

    public GetPoleCCElement(ue: number): HTMLElement {
        return (this.Tables[ue]?.querySelector("tbody > tr.cell_BUT_RESSOURCE") as HTMLElement)
            ?? this.GetPoleElements(ue)[this.POLE_CC_INDEX];
    }

    public GetPoleSaeElement(ue: number): HTMLElement {
        return (this.Tables[ue]?.querySelector("tbody > tr.cell_BUT_SAE") as HTMLElement)
            ?? this.GetPoleElements(ue)[this.POLE_SAE_INDEX];
    }

    public GetCCGradeElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.CC_RESSOURCE_SELECTOR);
    }

    public GetSAEGradeElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.SAE_RESSOURCE_SELECTOR);
    }

    public GetPoleElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.POLE_ELEMENT_FIRST_SELECTOR)
            .filter(element => element.querySelector(this.POLE_ELEMENT_SECOND_SELECTOR));
    }
}
