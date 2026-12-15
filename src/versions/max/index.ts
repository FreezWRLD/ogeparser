/**
 * Point d'entrée de la version Max.
 * Sur `bilanEtu.xhtml`, s'appuie directement sur `Content` et `MaxGradeDisplay` (héritant de
 * `MainPageGradeDisplay`), issus de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {Content} from "../../core/orchestrator/Content";
import {FixedCalculationStrategy} from "../../core/model/strategies/FixedCalculationStrategy";
import {MaxGradeDisplay} from "./MaxGradeDisplay";
import {DetailsPageView} from "./DetailsPageView";
import {AbsencesPageView} from "./AbsencesPageView";
import {OgeTheme} from "./OgeTheme";
import {OgeShell} from "./OgeShell";
import {SemesterStore} from "./SemesterStore";

/** Point d'entrée unifié de la version Max sur toutes les pages OGE */
(() => {
    if (window === window.top) {
        // Applique data-oge-theme sur <html> dès document_start pour éviter tout flash visuel
        OgeTheme.apply();
    }

    const boot = () => {
        if (window !== window.top) return;
        const win = window as unknown as {__ogeMaxBooted?: boolean};
        if (win.__ogeMaxBooted) return;
        win.__ogeMaxBooted = true;
        OgeTheme.apply();

        const hasOgeLayout = Boolean(
            document.querySelector(".layout-topbar, #menuform, .layout-content, #mainBilanForm, #mainFormDetailNote")
        );
        if (!hasOgeLayout) return;

        OgeShell.Ensure();
        void SemesterStore.Instance.syncSilently(false);

        if (window.location.pathname.includes("detailsEtu.xhtml") || document.getElementById("mainFormDetailNote")) {
            DetailsPageView.SetupWithAjaxObserver();
            return;
        }

        if (window.location.pathname.includes("absencesEtu.xhtml") || document.getElementById("ficheEtudiantForm")) {
            AbsencesPageView.SetupWithAjaxObserver();
            return;
        }

        if (window.location.pathname.includes("bilanEtu.xhtml") || document.getElementById("mainBilanForm")) {
            // Utilise directement Content et MaxGradeDisplay (héritant de MainPageGradeDisplay), issus d'Helix (helix7090)
            const content = new Content(new FixedCalculationStrategy(), new MaxGradeDisplay());
            Content.SetupWithAjaxObserver(content);
            return;
        }

        // Pages natives OGE (home, planning, dossier, absences, résultats...) :
        // applique une classe dédiée pour le thème clair/sombre unifié.
        document.body.classList.add("oge-native-page");
    };

    if (document.body) {
        boot();
    } else {
        document.addEventListener("DOMContentLoaded", boot, {once: true});
    }
})();
