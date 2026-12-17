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

        if (typeof poleSaeTr.compareDocumentPosition === "function" && typeof Node !== "undefined") {
            const idx = resources.findIndex(tr => Boolean(poleSaeTr.compareDocumentPosition(tr) & Node.DOCUMENT_POSITION_FOLLOWING));
            return idx === -1 ? resources.length : idx;
        }

        const toutesLignes = Array.from(this.Tables[ue]?.querySelectorAll("tbody > tr") ?? []);
        const idxPoleSae = toutesLignes.indexOf(poleSaeTr);
        if (idxPoleSae === -1) return resources.length;
        const idx = resources.findIndex(tr => toutesLignes.indexOf(tr) > idxPoleSae);
        return idx === -1 ? resources.length : idx;
    }

    /**
     * Extrait le coefficient d'une ressource ou SAÉ depuis son bloc titre (`td:first-child > div:first-child`)
     * en résistant aux badges intercalés (ex. « note programmée ») tout en préservant les `0` explicites,
     * et sans jamais lire les notes contenues dans les sections d'évaluation suivantes.
     *
     * @param conteneur Élément parent de la ligne ressource ou SAÉ.
     * @param selecteurPrincipal Sélecteur historique OGE (`div > span:nth-child(2)`).
     */
    public static ExtraireCoefficientDepuisSpans(
        conteneur: Element | null | undefined,
        selecteurPrincipal: string = "div > span:nth-child(2)"
    ): number {
        if (!conteneur) return 0;

        const premierDiv = conteneur.querySelector("td:first-child > div:first-child")
            ?? conteneur.querySelector("div:first-child");
        const conteneurTitre =
            (premierDiv?.querySelector("div:first-child") ?? premierDiv)
            ?? conteneur.querySelector("td:first-child")
            ?? conteneur;

        const spans = Array.from(conteneurTitre.querySelectorAll("span") ?? []);
        const motifCoeffAvecParens = /^\s*(?:coeff(?:\.|icient)?\s*:?\s*)?\(\s*\d+(?:[.,]\d+)?\s*\)\s*$/i;
        const motifNombrePur = /^\s*(?:coeff(?:\.|icient)?\s*:?\s*)?\d+(?:[.,]\d+)?\s*$/i;

        // 1. Priorité aux spans >= 1 du titre contenant un coefficient entre parenthèses ex. "(40.0)", "(0)"
        for (let i = spans.length - 1; i >= 1; i--) {
            const txt = spans[i]?.textContent ?? "";
            if (motifCoeffAvecParens.test(txt)) {
                return StringParser.ClearCoefficient(txt);
            }
        }

        // 2. Fallback si le premier span contient lui-même "(coeff)"
        if (spans.length > 0 && motifCoeffAvecParens.test(spans[0]?.textContent ?? "")) {
            return StringParser.ClearCoefficient(spans[0]?.textContent ?? "");
        }

        // 3. Sélecteur historique limité au bloc titre
        const principal = conteneurTitre.querySelector("span:nth-child(2)")
            ?? (conteneurTitre === conteneur ? conteneur.querySelector(selecteurPrincipal) : null);
        if (principal) {
            const txtPrincipal = StringParser.NettoyerDatesEtHoraires(principal.textContent ?? "");
            if (motifCoeffAvecParens.test(txtPrincipal) || motifNombrePur.test(txtPrincipal)) {
                return StringParser.ClearCoefficient(txtPrincipal);
            }
        }

        // 4. Spans >= 1 du bloc titre contenant un nombre pur
        for (let i = spans.length - 1; i >= 1; i--) {
            const txt = StringParser.NettoyerDatesEtHoraires(spans[i]?.textContent ?? "");
            if (motifNombrePur.test(txt)) {
                return StringParser.ClearCoefficient(txt);
            }
        }

        // 5. Dernier recours : "(nombre)" en fin de texte du bloc titre
        const brutTitre = StringParser.NettoyerDatesEtHoraires(conteneurTitre.textContent ?? "");
        const matchFin = brutTitre.match(/\(\s*(\d+(?:[.,]\d+)?)\s*\)\s*$/);
        if (matchFin) {
            return parseFloat(matchFin[1].replace(",", "."));
        }

        return 0;
    }

    /** Coefficient d'une UE */
    public UECoefficient(ue: number): number {
        const rawCoeff: string = this.Tables[ue]?.querySelector(this.UE_COEFFICENT_SELECTOR)?.textContent ?? "";
        const coeff = StringParser.ClearCoefficient(rawCoeff);
        return coeff > 0 ? coeff : 1;
    }

    /** Coefficient d'une Ressource */
    public RessourceCoefficient(ue: number, res: number): number {
        return GradeParser.ExtraireCoefficientDepuisSpans(
            this.GetResources(ue)[res],
            this.RESSOURCE_COEFFICENT_SELECTOR
        );
    }

    /** Coefficient d'une Section */
    public SectionCoefficient(ue: number, res: number, sect: number): number {
        const sectionEl = this.GetSections(ue, res)[sect];
        if (!sectionEl) return 0;

        const subs = Array.from(sectionEl.querySelectorAll("sub") ?? []);
        for (let i = subs.length - 1; i >= 0; i--) {
            const txt = StringParser.NettoyerDatesEtHoraires(subs[i]?.textContent ?? "");
            if (/\d/.test(txt)) {
                return StringParser.ClearCoefficient(txt);
            }
        }

        const brut = sectionEl.textContent ?? "";
        const idxFinCrochets = brut.lastIndexOf("]");
        if (idxFinCrochets !== -1) {
            const suffixe = StringParser.NettoyerDatesEtHoraires(brut.slice(idxFinCrochets + 1));
            if (/\d/.test(suffixe)) {
                return StringParser.ClearCoefficient(suffixe);
            }
        }

        return 0;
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

    /** Retourne l'élément `<tr>` correspondant à une ressource ou SAÉ en préservant l'encapsulation */
    public GetRessourceElement(ue: number, res: number): HTMLElement | null {
        return this.GetResources(ue)[res] ?? null;
    }

    private GetResources(ue: number): HTMLElement[] {
        return this.GetRawRessources(ue);
    }

    private GetSections(ue: number, res: number): HTMLElement[] {
        const resEl = this.GetResources(ue)[res];
        if (!resEl) return [];

        const firstTitleDiv = resEl.querySelector("td:first-child > div:first-child")
            ?? resEl.querySelector("div:first-child");

        const aCrochets = (el: Element): boolean => {
            const txt = el.textContent ?? "";
            return txt.includes("[") && txt.includes("]");
        };
        const estCandidate = (el: Element): boolean =>
            Boolean(el.querySelector("sub")) || aCrochets(el);

        return Array.from(resEl.querySelectorAll(this.SECTION_SELECTOR) ?? []).filter(div => {
            if (div === firstTitleDiv) return false;
            const enfants = Array.from(div.querySelectorAll(this.SECTION_SELECTOR) ?? []);
            const estConteneur = enfants.some(enfant => enfant !== div && estCandidate(enfant));
            if (estConteneur) return false;
            return estCandidate(div);
        }) as HTMLElement[];
    }
}
