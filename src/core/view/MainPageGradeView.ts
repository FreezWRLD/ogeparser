/**
 * Classe (`CELL_INSERTION_INDEX`, `AddGradeResultsToPage`, `AddGradeResultToPage`,
 * `AddMultipleResults`, `AddSingleResults`, `AddCell`) reconstruite par rétro-ingénierie depuis
 * `src/View/GradeDisplay/MainPage/MainPageGradeView.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `data-oge-cell` et l'injection de `IViewParser`.
 */
import {IViewParser} from "../model/parsing/IViewParser";
import {ViewParser} from "../model/parsing/ViewParser";
import {Semestre} from "../model/elements/Semestre";
import {UEDetails} from "../model/types/UEDetails";
import {DOMElementBuilder} from "./DOMElementBuilder";

/**
 * Gestion de l'affichage des résultats dans les tables de la page principale OGE.
 */
export class MainPageGradeView {
    private readonly CELL_INSERTION_INDEX = 1;
    private readonly viewParser: IViewParser;

    /**
     * Initialise la vue avec un analyseur d'affichage injecté.
     *
     * @param viewParser Interface d'accès aux lignes DOM d'OGE.
     */
    public constructor(viewParser: IViewParser) {
        this.viewParser = viewParser;
    }

    /**
     * Ajoute les résultats pour l'ensemble du semestre dans le tableau OGE.
     */
    public static AddGradeResultsToPage(semester: Semestre, viewParser: IViewParser = new ViewParser()): void {
        const view = new MainPageGradeView(viewParser);
        const n: number = Math.min(semester.UEList.length, viewParser.UECount);

        for (let i = 0; i < n; i++) {
            view.AddGradeResultToPage(i, semester.UEList[i].Details);
        }
    }

    /**
     * Ajoute les cellules de résultats à une table d'UE.
     */
    public AddGradeResultToPage(tableIndex: number, detailedUEResult: UEDetails): void {
        const ix = tableIndex;
        const d = detailedUEResult;
        const vp = this.viewParser;

        this.AddSingleResults(ix, d.UEResult, vp.GetUEElement, "ue");
        this.AddSingleResults(ix, d.CCResult, vp.GetPoleCCElement, "pole-cc");
        this.AddSingleResults(ix, d.SAEResult, vp.GetPoleSaeElement, "pole-sae");
        this.AddMultipleResults(ix, d.AllCCResults, vp.GetCCGradeElements, "res-cc");
        this.AddMultipleResults(ix, d.AllSAEResults, vp.GetSAEGradeElements, "res-sae");
    }

    private AddMultipleResults(
        tableIndex: number,
        results: (number | null)[],
        func: (ue: number) => HTMLElement[],
        type: string
    ): void {
        const elements: HTMLTableRowElement[] = func(tableIndex) as HTMLTableRowElement[];
        for (let i = 0; i < results.length; i++) {
            if (elements[i]) {
                this.AddCell(elements[i], results[i], `${type}-${i}`);
            }
        }
    }

    private AddSingleResults(
        tableIndex: number,
        ueResult: number | null,
        func: (ue: number) => HTMLElement | null,
        type: string
    ): void {
        const ueEl = func(tableIndex) as HTMLTableRowElement | null;
        if (ueEl) {
            this.AddCell(ueEl, ueResult, type);
        }
    }

    private AddCell(element: HTMLTableRowElement, result: number | null, type: string): void {
        // Évite de réinsérer si une cellule OGE existe déjà dans cette ligne
        const existingCell = element.querySelector('td[data-oge-cell="true"]');
        if (existingCell) {
            DOMElementBuilder.UpdateResultCell(existingCell as HTMLTableCellElement, result);
        } else {
            const cell = DOMElementBuilder.CreateResultCell(result, type);
            element.insertCell(this.CELL_INSERTION_INDEX).replaceWith(cell);
        }
    }
}
