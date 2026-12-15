/**
 * Point d'entrée de la version Basic.
 * Remplace `src/ContentScript.ts` et `src/DependencyInjector.ts` d'OGE Parser v5.7 créé par
 * Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) et exécute
 * directement le socle rétro-ingéniéré (`Content` + `MainPageGradeDisplay`) — voir README.md (art. L122-6-1 CPI).
 */
import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";

/** Point d'entrée de la version Basic */
(() => {
    const content = new Content(new FixedCalculationStrategy(), new MainPageGradeDisplay());
    Content.SetupWithAjaxObserver(content);
})();
