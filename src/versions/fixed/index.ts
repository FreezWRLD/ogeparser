import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {FixedGradeDisplay} from "./FixedGradeDisplay";

/** Point d'entrée de la version Fixed */
(() => {
    const content = new Content(new FixedCalculationStrategy(), new FixedGradeDisplay());
    content.Setup();
})();
