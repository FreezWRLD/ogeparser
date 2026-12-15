/**
 * Stratégie ajoutée par Joachim (`FreezWRLD`) pour la pondération officielle BUT par pôles,
 * étendant le modèle de calcul issu de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix
 * (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {calculerMoyennePonderee, ElementPondere} from "../math/MoyennePonderee";
import {IUECalculationStrategy, ParametresCalculUE} from "./IUECalculationStrategy";

const COEFF_POLE_RESSOURCES_DEFAUT = 60;
const COEFF_POLE_SAE_DEFAUT = 40;

/**
 * Stratégie officielle BUT appliquant la pondération entre le Pôle Ressources et le Pôle SAÉ
 * (selon les coefficients des pôles extraits d'OGE, ex. 60 / 40).
 */
export class StrategieCalculPolesBUT implements IUECalculationStrategy {
    public readonly id: string = "poles-but";
    public readonly nom: string = "Modèle officiel par pôles (BUT)";
    public readonly description: string = "Calcul officiel BUT avec pondération des Pôles Ressources et SAÉ";

    /**
     * Calcule la moyenne de l'UE par agrégation pondérée des pôles disponibles.
     *
     * @param parametres Moyennes et coefficients des pôles de l'UE.
     * @returns Moyenne pondérée de l'UE, ou `null` si aucun pôle n'est noté.
     */
    public calculerMoyenneUE(parametres: ParametresCalculUE): number | null {
        const coeffCC = (parametres.coeffPoleCC !== undefined && parametres.coeffPoleCC > 0)
            ? parametres.coeffPoleCC
            : COEFF_POLE_RESSOURCES_DEFAUT;
        const coeffSAE = (parametres.coeffPoleSAE !== undefined && parametres.coeffPoleSAE > 0)
            ? parametres.coeffPoleSAE
            : COEFF_POLE_SAE_DEFAUT;

        const poles: ElementPondere[] = [
            {moyenne: parametres.moyenneCC, coefficient: coeffCC},
            {moyenne: parametres.moyenneSAE, coefficient: coeffSAE}
        ];

        return calculerMoyennePonderee(poles);
    }
}
