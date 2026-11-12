import {Semestre} from "../model/elements/Semestre";

/** Interface d'affichage des résultats sur OGE */
export interface GradeDisplay {
    DisplayWarning(): void;
    DisplayGrades(semester: Semestre): void;
    UpdateGrades?(semester: Semestre): void;
}
