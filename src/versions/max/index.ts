import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MaxGradeDisplay} from "./MaxGradeDisplay";

/** Point d'entrée de la version Max (v6.0.0) */
(() => {
    const content = new Content(new FixedCalculationStrategy(), new MaxGradeDisplay());
    Content.SetupWithAjaxObserver(content);
})();
