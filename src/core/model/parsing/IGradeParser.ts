/**
 * Contrat d'abstraction pour l'analyse des données pédagogiques dans le DOM OGE.
 * Dépend du modèle de paires note/coefficient reconstruit depuis OGE Parser v5.7
 * d'Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg)
 * — voir README.md (art. L122-6-1 CPI).
 */
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/**
 * Interface d'extraction des notes, coefficients et intitulés depuis une vue OGE.
 */
export interface IGradeParser {
    /** Nombre total d'UE détectées. */
    readonly UECount: number;

    /**
     * Extrait les paires note/coefficient d'une section donnée.
     *
     * @param ue Index de l'UE.
     * @param res Index de la ressource dans l'UE.
     * @param sect Index de la section dans la ressource.
     */
    GetGrades(ue: number, res: number, sect: number): GradeCoefficientPair[];

    /** Nombre de ressources (et SAÉ) dans une UE. */
    RessourceCount(ue: number): number;

    /** Nombre de sections d'évaluation dans une ressource. */
    SectionCount(ue: number, res: number): number;

    /** Index de séparation à partir duquel commencent les SAÉ dans l'UE (`-1` si absent). */
    SaeIndex(ue: number): number;

    /** Coefficient de l'UE. */
    UECoefficient(ue: number): number;

    /** Coefficient d'une ressource ou SAÉ. */
    RessourceCoefficient(ue: number, res: number): number;

    /** Coefficient d'une section d'évaluation. */
    SectionCoefficient(ue: number, res: number, sect: number): number;

    /** Coefficient du pôle Ressources (contrôle continu). */
    PoleCCCoefficient(ue: number): number;

    /** Coefficient du pôle SAÉ. */
    PoleSAECoefficient(ue: number): number;

    /** Intitulé de l'UE. */
    UEName(ue: number): string;

    /** Intitulé complet d'une ressource ou SAÉ. */
    RessourceName(ue: number, res: number): string;

    /** Intitulé d'une section d'évaluation. */
    SectionName(ue: number, res: number, sect: number): string;
}
