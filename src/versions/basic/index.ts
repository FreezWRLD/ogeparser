import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";

/** Point d'entrée de la version Basic */
(() => {
    const content = new Content(new FixedCalculationStrategy(), new MainPageGradeDisplay());
    Content.SetupWithAjaxObserver(content);
})();
