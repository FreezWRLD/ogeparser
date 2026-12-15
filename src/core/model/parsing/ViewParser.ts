/**
 * Accesseurs DOM bindés (`GetUEElement`, `GetPoleCCElement`, `GetPoleSaeElement`,
 * `GetCCGradeElements`, `GetSAEGradeElements`, `GetPoleElements`) reconstruits par rétro-ingénierie
 * depuis `src/Model/LogicLayer/Parsing/ViewParser.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 *
 * Refactorisation par Joachim (`FreezWRLD`) : suppression du singleton et implémentation de `IViewParser`.
 */
import {IViewParser} from "./IViewParser";
import {Parser} from "./Parser";

/**
 * Accès aux éléments du DOM pour l'affichage et l'insertion des moyennes.
 */
export class ViewParser extends Parser implements IViewParser {
    /**
     * Crée un analyseur d'affichage ciblant la racine DOM fournie.
     *
     * @param racine Nœud parent contenant les tables OGE.
     */
    public constructor(racine?: ParentNode) {
        super(racine);
        this.GetUEElement = this.GetUEElement.bind(this);
        this.GetPoleCCElement = this.GetPoleCCElement.bind(this);
        this.GetPoleSaeElement = this.GetPoleSaeElement.bind(this);
        this.GetCCGradeElements = this.GetCCGradeElements.bind(this);
        this.GetSAEGradeElements = this.GetSAEGradeElements.bind(this);
    }

    public GetUEElement(ue: number): HTMLElement | null {
        return (this.Tables[ue]?.querySelector(this.UE_SELECTOR) as HTMLElement | null) ?? null;
    }

    public GetCCGradeElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.CC_RESSOURCE_SELECTOR);
    }

    public GetSAEGradeElements(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue, this.SAE_RESSOURCE_SELECTOR);
    }
}
