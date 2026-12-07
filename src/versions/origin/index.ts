import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MainPageGradeDisplay} from "../../core/view/MainPageGradeDisplay";

/** Point d'entrée de la version Origin (Glassmorphisme) */
(() => {
    document.body.classList.add("oge-show-raw-tables");

    const formatOriginCoeffs = (): void => {
        const subs = document.querySelectorAll(
            "#mainBilanForm table tbody tr:not(.cell_BUT_RESSOURCE, .cell_BUT_SAE) > td:first-child > div:not(:first-child) sub"
        );
        subs.forEach(sub => {
            const raw = sub.textContent ?? "";
            const num = parseFloat(raw.replace(/[()]/g, "").replace(",", ".").trim());
            if (!isNaN(num) && num > 0) {
                const formatted = Number.isInteger(num) ? num.toString() : parseFloat(num.toFixed(2)).toString();
                const heat = Math.min(1, Math.max(0, (num - 1) / 9)).toFixed(2);
                sub.setAttribute("data-oge-coeff", `x${formatted}`);
                (sub as HTMLElement).style.setProperty("--coeff-heat", heat);
            }
        });
    };

    const content = new Content(new FixedCalculationStrategy(), new MainPageGradeDisplay());
    Content.SetupWithAjaxObserver(content);
    formatOriginCoeffs();

    const observeTarget = document.querySelector(".layout-content") ?? document.body;
    if (observeTarget && typeof MutationObserver !== "undefined") {
        const observer = new MutationObserver(() => formatOriginCoeffs());
        observer.observe(observeTarget, {childList: true, subtree: true});
    }
})();
