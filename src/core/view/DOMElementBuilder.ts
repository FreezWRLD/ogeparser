/**
 * Classe (`CLASS_NAME = "R"`, `CAN_BE_ORANGE`, `CreateResultCell`, `CreateTableCell`, `AddClasses`,
 * `GetColor` anciennement `GetGradeColor` avec classes `Green`/`Orange`/`Red`/`Black` et seuils 8/10)
 * reconstruite par rétro-ingénierie depuis `src/View/DOMElementBuilder.ts` de l'extension originale
 * OGE Parser v5.7 créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Extensions par Joachim (`FreezWRLD`) : `UpdateResultCell`, `data-oge-*`, `textContent` et `number | null`.
 */

/**
 * Créateur et gestionnaire des éléments HTML injectés pour les résultats OGE.
 */
export class DOMElementBuilder {
    private static readonly CLASS_NAME = "R";
    private static readonly CAN_BE_ORANGE = true;

    /**
     * Crée une cellule HTML `<td>` contenant le résultat.
     * @param result Résultat numérique de la moyenne, ou `null` si indisponible
     * @param cellType Identifiant optionnel du type de cellule
     */
    public static CreateResultCell(result: number | null, cellType: string = "result"): HTMLTableCellElement {
        const color = this.GetColor(result);
        const cell = this.CreateTableCell(result, [this.CLASS_NAME, color]);
        cell.setAttribute("data-oge-cell", "true");
        cell.setAttribute("data-oge-type", cellType);
        return cell;
    }

    /**
     * Met à jour une cellule existante en place.
     */
    public static UpdateResultCell(cell: HTMLTableCellElement, result: number | null): void {
        const text = (result !== null && Number.isFinite(result) && result >= 0)
            ? result.toFixed(2)
            : "\u00A0N/A\u00A0";
        cell.textContent = text;

        cell.classList.remove("Green", "Orange", "Red", "Black");
        cell.classList.add(this.GetColor(result));
    }

    private static CreateTableCell(value: number | string | null, classesToAdd: string[]): HTMLTableCellElement {
        const child = document.createElement("td");
        let text: string = "\u00A0N/A\u00A0";

        if (typeof value === "number") {
            if (Number.isFinite(value) && value >= 0) {
                text = value.toFixed(2);
            }
        } else if (typeof value === "string") {
            text = value;
        }

        child.textContent = text;
        this.AddClasses(child, classesToAdd);
        return child;
    }

    private static AddClasses(child: HTMLElement, classesToAdd: string[]): void {
        classesToAdd.forEach(type => {
            child.classList.add(type);
        });
    }

    /**
     * Détermine la classe CSS sémantique (`Green`, `Orange`, `Red`, `Black`) selon la note.
     *
     * @param grade Moyenne ou note sur 20, ou `null` si absente.
     */
    public static GetColor(grade: number | null): string {
        let color = "Black";
        if (grade !== null && Number.isFinite(grade)) {
            if (grade >= 10) {
                color = "Green";
            } else if (this.CAN_BE_ORANGE && grade >= 8) {
                color = "Orange";
            } else {
                color = "Red";
            }
        }
        return color;
    }
}
