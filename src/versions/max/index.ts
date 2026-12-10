import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MaxGradeDisplay} from "./MaxGradeDisplay";
import {DetailsPageView} from "./DetailsPageView";

/** Point d'entrée de la version Max */
(() => {
    if (window.location.pathname.includes("detailsEtu.xhtml") || document.getElementById("mainFormDetailNote")) {
        DetailsPageView.SetupWithAjaxObserver();
        return;
    }

    const content = new Content(new FixedCalculationStrategy(), new MaxGradeDisplay());
    Content.SetupWithAjaxObserver(content);
})();
