/** Résultats détaillés d'une UE */
export interface UEDetails {
    Name: string;
    UEResult: number;
    CCResult: number;
    SAEResult: number;
    AllCCResults: number[];
    AllSAEResults: number[];
    Coefficient?: number;
    PoleCCCoeff?: number;
    PoleSAECoeff?: number;
}
