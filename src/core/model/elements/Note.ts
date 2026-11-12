import {Element} from "./Element";
import {GradeCoefficientPair} from "../types/GradeCoefficientPair";

/** Représente une Note */
export class Note extends Element {
    private readonly grade: number;

    /**
     * Constructeur par défaut d'une Note
     * @param grade Paire de la note sur 20 et de son coefficient
     */
    public constructor(grade: GradeCoefficientPair) {
        super(grade.coefficient, []);
        this.grade = grade.grade;
    }

    public get Average(): number {
        return this.grade;
    }
}
