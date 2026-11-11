import {Semestre} from "../Model/Types/Grades/Elements/Semestre";

export interface GradeDisplay {
    DisplayWarning(): void;
    DisplayGrades(semester: Semestre): void;
}
