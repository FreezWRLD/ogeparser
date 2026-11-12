import {Content} from "../../core/orchestrator/Content";
import {OriginCalculationStrategy} from "../../core/model/strategies/OriginCalculationStrategy";

/** Point d'entrée de la version Origin */
(() => {
    const content = new Content(new OriginCalculationStrategy());
    content.Setup();
})();
