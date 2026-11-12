import {Content} from "../../core/orchestrator/Content";
import {OriginCalculationStrategy} from "../../core/model/strategies/OriginCalculationStrategy";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MixedGradeDisplay} from "./MixedGradeDisplay";

/** Point d'entrée de la version Mixed */
(() => {
    // Restauration du mode préféré depuis localStorage (par défaut: fixed)
    const savedMode = (typeof localStorage !== "undefined" && localStorage.getItem("oge_calculation_mode")) || "fixed";
    const initialStrategy = savedMode === "origin" ? new OriginCalculationStrategy() : new FixedCalculationStrategy();

    let content: Content;

    const display = new MixedGradeDisplay((strategy) => {
        content.SwitchStrategy(strategy);
    }, savedMode);

    content = new Content(initialStrategy, display);
    content.Setup();
})();
