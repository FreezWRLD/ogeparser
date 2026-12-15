/**
 * Singleton et méthodes (`Instance`, `Reset`, `GetGrades`, `RessourceCount`, `SectionCount`,
 * `SaeIndex`, `UECoefficient`, `RessourceCoefficient`, `SectionCoefficient`, `UEName`,
 * `GetResources`, `GetSections`) reconstruits par rétro-ingénierie depuis
 * `src/Model/LogicLayer/Parsing/GradeParser.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Ajouts/fiabilisations par Joachim (`FreezWRLD`) : `SaeIndex` via `compareDocumentPosition`,
 * `PoleCCCoefficient` et `PoleSAECoefficient`.
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";
import {Parser} from "./Parser";
import {StringParser} from "./StringParser";
import {ViewParser} from "./ViewParser";

/**
 * Analyseur syntaxique du relevé de notes OGE
 */
export class GradeParser extends Parser {
    private static instance: GradeParser;

    private constructor() {
        super();
    }

    public static get Instance(): GradeParser {
        return this.instance || (this.instance = new this());
    }

    public static Reset(): void {
        this.instance = new this();
    }

    /**
     * Parse et renvoie les notes et coefficients d'une section
     */
    public GetGrades(ue: number, res: number, sect: number): GradeCoefficientPair[] {
        const sectionEl = this.GetSections(ue, res)[sect];
        return StringParser.GetNotesFromSectionInnerText(sectionEl?.textContent ?? "");
    }

    /** Nombre de ressources dans une UE */
    public RessourceCount(ue: number): number {
        return this.GetResources(ue).length;
    }

    /** Nombre de sections dans une ressource */
    public SectionCount(ue: number, res: number): number {
        return this.GetSections(ue, res).length;
    }

    /** Index de séparation à partir duquel commencent les SAÉ dans l'UE */
    public SaeIndex(ue: number): number {
        const resources = this.GetResources(ue);
        const poleSaeTr = (this.Tables[ue]?.querySelector("tbody > tr.cell_BUT_SAE") as HTMLElement | null)
            ?? ViewParser.Instance.GetPoleSaeElement(ue);
        if (!poleSaeTr) return -1;

        const idx = resources.findIndex(tr => Boolean(poleSaeTr.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_FOLLOWING));
        return idx === -1 ? resources.length : idx;
    }

    /** Coefficient de l'UE */
    public UECoefficient(ue: number): number {
        const rawCoeff: string = this.Tables[ue]?.querySelector(this.UE_COEFFICENT_SELECTOR)?.textContent ?? "";
        const coeff = StringParser.ClearCoefficient(rawCoeff);
        return coeff > 0 ? coeff : 1;
    }

    /** Coefficient d'une Ressource */
    public RessourceCoefficient(ue: number, res: number): number {
        const rawCoeff: string = this.GetResources(ue)[res]?.querySelector(this.RESSOURCE_COEFFICENT_SELECTOR)?.textContent ?? "";
        return StringParser.ClearCoefficient(rawCoeff);
    }

    /** Coefficient d'une Section */
    public SectionCoefficient(ue: number, res: number, sect: number): number {
        const rawCoeff: string = this.GetSections(ue, res)[sect]?.querySelector(this.SECTION_COEFFICENT_SELECTOR)?.textContent ?? "";
        return StringParser.ClearCoefficient(rawCoeff);
    }

    /** Coefficient du Pôle Ressource (CC) */
    public PoleCCCoefficient(ue: number): number {
        const el = ViewParser.Instance.GetPoleCCElement(ue);
        const text = el?.textContent ?? "";
        const coeff = StringParser.ClearCoefficient(text);
        return coeff > 0 ? coeff : 60;
    }

    /** Coefficient du Pôle SAÉ */
    public PoleSAECoefficient(ue: number): number {
        const el = ViewParser.Instance.GetPoleSaeElement(ue);
        const text = el?.textContent ?? "";
        const coeff = StringParser.ClearCoefficient(text);
        return coeff > 0 ? coeff : 40;
    }

    /** Nom de l'UE */
    public UEName(ue: number): string {
        return this.Tables[ue]
            ?.querySelector(this.UE_NAME_SELECTOR)
            ?.childNodes[0]
            ?.textContent
            ?.replace(/\n */g, "")
            ?? `UE ${ue + 1}`;
    }

    private GetResources(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue);
    }

    private GetSections(ue: number, res: number): HTMLElement[] {
        return Array.from(
            this.GetResources(ue)[res]?.querySelectorAll(this.SECTION_SELECTOR) ?? []
        ).filter(p => p.querySelector("sub")) as HTMLElement[];
    }
}
