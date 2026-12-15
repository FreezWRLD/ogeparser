/**
 * Classe (`CELL_INSERTION_INDEX`, `AddGradeResultsToPage`, `AddGradeResultToPage`,
 * `AddMultipleResults`, `AddSingleResults`, `AddCell`) reconstruite par rétro-ingénierie depuis
 * `src/View/GradeDisplay/MainPage/MainPageGradeView.ts` de l'extension originale OGE Parser v5.7
 * créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Étendue par Joachim (`FreezWRLD`) avec `UpdateGradeResultsOnPage`, `UpdateGradeResultOnPage` et `data-oge-cell`.
 */
import {ViewParser} from "../model/parsing/ViewParser";
import {Semestre} from "../model/elements/Semestre";
import {UEDetails} from "../model/types/UEDetails";
import {DOMElementBuilder} from "./DOMElementBuilder";

/**
 * Gestion de l'affichage des résultats dans les tables de la page principale OGE
 */
export class MainPageGradeView {
    private readonly CELL_INSERTION_INDEX = 1;

    /**
     * Ajoute les résultats pour l'ensemble du semestre
     */
    public static AddGradeResultsToPage(semester: Semestre): void {
        const view = new MainPageGradeView();
        const n: number = Math.min(semester.UEList.length, ViewParser.Instance.UECount);

        for (let i = 0; i < n; i++) {
            view.AddGradeResultToPage(i, semester.UEList[i].Details);
        }
    }

    /**
     * Met à jour les résultats déjà affichés sur la page (pour le changement dynamique de mode)
     */
    public static UpdateGradeResultsOnPage(semester: Semestre): void {
        const view = new MainPageGradeView();
        const n: number = Math.min(semester.UEList.length, ViewParser.Instance.UECount);

        for (let i = 0; i < n; i++) {
            view.UpdateGradeResultOnPage(i, semester.UEList[i].Details);
        }
    }

    /**
     * Ajoute les cellules de résultats à une table d'UE
     */
    public AddGradeResultToPage(tableIndex: number, detailedUEResult: UEDetails): void {
        const ix = tableIndex;
        const d = detailedUEResult;
        const vp = ViewParser.Instance;

        this.AddSingleResults(ix, d.UEResult, vp.GetUEElement, "ue");
        this.AddSingleResults(ix, d.CCResult, vp.GetPoleCCElement, "pole-cc");
        this.AddSingleResults(ix, d.SAEResult, vp.GetPoleSaeElement, "pole-sae");
        this.AddMultipleResults(ix, d.AllCCResults, vp.GetCCGradeElements, "res-cc");
        this.AddMultipleResults(ix, d.AllSAEResults, vp.GetSAEGradeElements, "res-sae");
    }

    /**
     * Met à jour les cellules de résultats d'une table d'UE
     */
    public UpdateGradeResultOnPage(tableIndex: number, detailedUEResult: UEDetails): void {
        const ix = tableIndex;
        const d = detailedUEResult;
        const vp = ViewParser.Instance;

        this.UpdateSingleResult(ix, d.UEResult, vp.GetUEElement);
        this.UpdateSingleResult(ix, d.CCResult, vp.GetPoleCCElement);
        this.UpdateSingleResult(ix, d.SAEResult, vp.GetPoleSaeElement);
        this.UpdateMultipleResults(ix, d.AllCCResults, vp.GetCCGradeElements);
        this.UpdateMultipleResults(ix, d.AllSAEResults, vp.GetSAEGradeElements);
    }

    private AddMultipleResults(tableIndex: number, results: number[], func: (ue: number) => HTMLElement[], type: string): void {
        const elements: HTMLTableRowElement[] = <HTMLTableRowElement[]>func(tableIndex);
        for (let i = 0; i < results.length; i++) {
            if (elements[i]) {
                this.AddCell(elements[i], results[i], `${type}-${i}`);
            }
        }
    }

    private AddSingleResults(tableIndex: number, ueResult: number, func: (ue: number) => HTMLElement, type: string): void {
        const ueEl: HTMLTableRowElement = <HTMLTableRowElement>func(tableIndex);
        if (ueEl) {
            this.AddCell(ueEl, ueResult, type);
        }
    }

    private AddCell(element: HTMLTableRowElement, result: number, type: string): void {
        // Évite de réinsérer si une cellule OGE existe déjà dans cette ligne
        const existingCell = element.querySelector('td[data-oge-cell="true"]');
        if (existingCell) {
            DOMElementBuilder.UpdateResultCell(existingCell as HTMLTableCellElement, result);
            return;
        }

        const cell = DOMElementBuilder.CreateResultCell(result, type);
        element.insertCell(this.CELL_INSERTION_INDEX).replaceWith(cell);
    }

    private UpdateSingleResult(tableIndex: number, result: number, func: (ue: number) => HTMLElement): void {
        const row = <HTMLTableRowElement>func(tableIndex);
        if (row) {
            const cell = row.querySelector('td[data-oge-cell="true"]') as HTMLTableCellElement | null;
            if (cell) {
                DOMElementBuilder.UpdateResultCell(cell, result);
            }
        }
    }

    private UpdateMultipleResults(tableIndex: number, results: number[], func: (ue: number) => HTMLElement[]): void {
        const rows = <HTMLTableRowElement[]>func(tableIndex);
        for (let i = 0; i < results.length; i++) {
            const row = rows[i];
            if (row) {
                const cell = row.querySelector('td[data-oge-cell="true"]') as HTMLTableCellElement | null;
                if (cell) {
                    DOMElementBuilder.UpdateResultCell(cell, results[i]);
                }
            }
        }
    }
}
