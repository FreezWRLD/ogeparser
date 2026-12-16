/**
 * Point d'entrée de la version Origin (Glassmorphisme).
 * Exécute directement le socle `Content` + `MainPageGradeDisplay` reconstruit par rétro-ingénierie
 * depuis OGE Parser v5.7 d'Helix (`helix7090`, Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg),
 * et s'appuie sur les sélecteurs OGE `.cell_BUT_RESSOURCE` / `.cell_BUT_SAE` ainsi que sur les
 * cellules `td.R` (`.Green`/`.Orange`/`.Red`/`.Black`) — voir README.md (art. L122-6-1 CPI).
 *
 * Note métier : le thème Origin utilise la stratégie officielle `StrategieCalculPolesBUT`
 * (pondération des pôles BUT) et non l'ancienne méthode directe `StrategieCalculDirectRessources`
 * qui suppose l'égalité entre somme des coefficients des ressources et coefficient du pôle.
 */
import {Content} from "../../core/orchestrator/Content";
import {StrategieCalculPolesBUT} from "../../core/model/strategies/StrategieCalculPolesBUT";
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
            if (Number.isFinite(num) && num > 0) {
                const formatted = Number.isInteger(num) ? num.toString() : parseFloat(num.toFixed(2)).toString();
                const heat = Math.min(1, Math.max(0, (num - 1) / 9)).toFixed(2);
                sub.setAttribute("data-oge-coeff", `x${formatted}`);
                (sub as HTMLElement).style.setProperty("--coeff-heat", heat);
            }
        });
    };

    const content = new Content(new StrategieCalculPolesBUT(), new MainPageGradeDisplay());
    Content.SetupWithAjaxObserver(content);
    formatOriginCoeffs();

    const observeTarget = document.querySelector(".layout-content") ?? document.body;
    if (observeTarget && typeof MutationObserver !== "undefined") {
        const observer = new MutationObserver(() => formatOriginCoeffs());
        observer.observe(observeTarget, {childList: true, subtree: true});
    }
})();
