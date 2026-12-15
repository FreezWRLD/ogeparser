/**
 * Reproduit directement l'algorithme de moyenne pondérée directe d'OGE Parser v5.7
 * créé par Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg,
 * issu de `Element.GetAverage`) — voir README.md (art. L122-6-1 CPI).
 */
import {calculerMoyennePonderee} from "../math/MoyennePonderee";
import {IUECalculationStrategy, ParametresCalculUE} from "./IUECalculationStrategy";

/**
 * Stratégie historique calculant directement la moyenne pondérée de toutes les ressources
 * et SAÉ d'une UE sans passer par les pôles.
 *
 * Limite métier : cette approche suppose implicitement que la somme des coefficients des
 * ressources notées d'un pôle est égale au coefficient du pôle. Cela coïncide souvent
 * dans le programme national, mais devient faux dès qu'une ressource est neutralisée ou
 * n'a pas encore de note publiée.
 */
export class StrategieCalculDirectRessources implements IUECalculationStrategy {
    public readonly id: string = "direct-ressources";
    public readonly nom: string = "Modèle direct par ressources (v5.7)";
    public readonly description: string = "Moyenne pondérée directe des ressources et SAÉ sans séparation par pôles";

    /**
     * Calcule la moyenne de l'UE directement à partir de la liste de ses ressources et SAÉ.
     *
     * @param parametres Paramètres contenant la liste complète des ressources de l'UE.
     * @returns Moyenne pondérée directe, ou `null` si aucune ressource n'est notée.
     */
    public calculerMoyenneUE(parametres: ParametresCalculUE): number | null {
        return calculerMoyennePonderee(parametres.ressources);
    }
}
