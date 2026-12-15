/**
 * Méthodes (`GetGrades`, `RessourceCount`, `SectionCount`, `SaeIndex`, `UECoefficient`,
 * `RessourceCoefficient`, `SectionCoefficient`, `UEName`, `GetResources`, `GetSections`)
 * reconstruites par rétro-ingénierie depuis `src/Model/LogicLayer/Parsing/GradeParser.ts`
 * de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 *
 * Ajouts et refactorisation par Joachim (`FreezWRLD`) : suppression du singleton,
 * suppression de la dépendance à `ViewParser`, implémentation de `IGradeParser` avec
 * `RessourceName` / `SectionName`, `PoleCCCoefficient` et `PoleSAECoefficient`.
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";
import {IGradeParser} from "./IGradeParser";
import {Parser} from "./Parser";
import {StringParser} from "./StringParser";

/**
 * Analyseur syntaxique du relevé de notes OGE.
 */
export class GradeParser extends Parser implements IGradeParser {
    /**
     * Crée un analyseur de notes pour une racine DOM donnée.
     *
     * @param racine Nœud parent contenant les tables de relevé de notes OGE.
     */
    public constructor(racine?: ParentNode) {
        super(racine);
    }

    /**
     * Parse et renvoie les notes et coefficients d'une section.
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
        const poleSaeTr = this.GetPoleSaeElement(ue);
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
        const el = this.GetPoleCCElement(ue);
        const text = el?.textContent ?? "";
        const coeff = StringParser.ClearCoefficient(text);
        return coeff > 0 ? coeff : 60;
    }

    /** Coefficient du Pôle SAÉ */
    public PoleSAECoefficient(ue: number): number {
        const el = this.GetPoleSaeElement(ue);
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

    /** Intitulé d'une ressource ou SAÉ */
    public RessourceName(ue: number, res: number): string {
        const trEl = this.GetResources(ue)[res];
        const labelEl = trEl?.querySelector("td:first-child > div:first-child")
            ?? trEl?.querySelector("td:first-child");
        return labelEl?.textContent?.trim().replace(/\s+/g, " ") ?? "";
    }

    /** Intitulé d'une section d'évaluation */
    public SectionName(ue: number, res: number, sect: number): string {
        const secEl = this.GetSections(ue, res)[sect];
        const raw = secEl?.textContent?.trim() ?? "";
        const bracketIdx = raw.indexOf("[");
        return bracketIdx > 0 ? raw.slice(0, bracketIdx).trim() : "";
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
