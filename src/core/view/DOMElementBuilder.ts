/**
 * Classe (`CLASS_NAME = "R"`, `CAN_BE_ORANGE`, `CreateResultCell`, `CreateTableCell`, `AddClasses`,
 * `GetColor` anciennement `GetGradeColor` avec classes `Green`/`Orange`/`Red`/`Black` et seuils 8/10)
 * reconstruite par rétro-ingénierie depuis `src/View/DOMElementBuilder.ts` de l'extension originale
 * OGE Parser v5.7 créée par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 * Extensions par Joachim (`FreezWRLD`) : `UpdateResultCell`, `CreateGradeElement`, `data-oge-*` et `textContent`.
 */
import {GradeCoefficientPair} from "../model/types/GradeCoefficientPair";

/**
 * Créateur et gestionnaire des éléments HTML injectés pour les résultats OGE
 */
export class DOMElementBuilder {
    private static readonly CLASS_NAME = "R";
    private static readonly CAN_BE_ORANGE = true;

    /**
     * Crée une cellule HTML <td> contenant le résultat
     * @param result Résultat numérique de la moyenne
     * @param cellType Identifiant optionnel du type de cellule pour mise à jour dynamique
     */
    public static CreateResultCell(result: number, cellType: string = "result"): HTMLTableCellElement {
        const color = this.GetColor(result);
        const cell = this.CreateTableCell(result, [this.CLASS_NAME, color]);
        cell.setAttribute("data-oge-cell", "true");
        cell.setAttribute("data-oge-type", cellType);
        return cell;
    }

    /**
     * Met à jour une cellule existante en place
     */
    public static UpdateResultCell(cell: HTMLTableCellElement, result: number): void {
        const text = (!isNaN(result) && result >= 0) ? result.toFixed(2) : "\u00A0N/A\u00A0";
        cell.textContent = text;

        // Mise à jour de la couleur
        cell.classList.remove("Green", "Orange", "Red", "Black");
        cell.classList.add(this.GetColor(result));
    }

    /**
     * Crée une note avec son coefficient pour l'ajouter à la section
     */
    public static CreateGradeElement(grade: GradeCoefficientPair): HTMLSpanElement {
        const child = document.createElement("span");
        child.textContent = grade.grade.toString();
        return child;
    }

    private static CreateTableCell(value: number | string, classesToAdd: string[]): HTMLTableCellElement {
        const child = document.createElement("td");
        let text: string = "\u00A0N/A\u00A0";

        if (typeof value === "number") {
            if (!isNaN(value) && value >= 0) {
                text = value.toFixed(2);
            }
        } else {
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

    public static GetColor(grade: number): string {
        let color = "Black";
        if (!isNaN(grade)) {
            if (grade >= 10) {
                color = "Green";
            } else {
                if (this.CAN_BE_ORANGE && grade >= 8) {
                    color = "Orange";
                } else {
                    color = "Red";
                }
            }
        }
        return color;
    }
}
