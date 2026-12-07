import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MaxGradeDisplay} from "./MaxGradeDisplay";

/** Point d'entrée de la version Max (v6.0.0) */
(() => {
    // La version Max utilise exclusivement la stratégie officielle BUT
    const strategy = new FixedCalculationStrategy();
    const display = new MaxGradeDisplay();

    const content = new Content(strategy, display);
    content.Setup();
})();
