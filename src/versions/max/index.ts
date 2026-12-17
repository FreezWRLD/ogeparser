/**
 * Point d'entrée et racine de composition (Composition Root) de la version Max.
 * Sur `bilanEtu.xhtml`, s'appuie directement sur `Content` et `MaxGradeDisplay` (héritant de
 * `MainPageGradeDisplay`), issus de la rétro-ingénierie d'OGE Parser v5.7 créé par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 */
import {IUECalculationStrategy} from "../../core/model/strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../../core/model/strategies/StrategieCalculPolesBUT";
import {EvaluateurValidationBUT} from "../../core/model/validation/EvaluateurValidationBUT";
import {Content} from "../../core/orchestrator/Content";
import {AbsencesPageView} from "./AbsencesPageView";
import {DetailsPageView} from "./DetailsPageView";
import {simplifierOngletsSemestresNatifs} from "./DomUtils";
import {MaxDashboard} from "./MaxDashboard";
import {MaxGradeDisplay} from "./MaxGradeDisplay";
import {OgeShell, extraireNomEtudiant} from "./OgeShell";
import {OgeTheme} from "./OgeTheme";
import {SemesterStore} from "./SemesterStore";
import {CalculateurParcours} from "./services/CalculateurParcours";
import {ClientAjaxOge} from "./services/ClientAjaxOge";
import {HistoriqueMoyennes} from "./services/HistoriqueMoyennes";
import {ParseurBilanHtml} from "./services/ParseurBilanHtml";
import {AnalyseurStatistiquesJury} from "./services/StatistiquesJury";
import {SuiviNouvellesNotes} from "./services/SuiviNouvellesNotes";
import {PreferencesStockageLocal} from "./storage/PreferencesStockage";
import {RenduStatsJury} from "./views/RenduStatsJury";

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

        // Racine de composition unique (injection des dépendances sans singletons)
        const preferences = new PreferencesStockageLocal();
        const strategie: IUECalculationStrategy = new StrategieCalculPolesBUT();
        const evaluateur = new EvaluateurValidationBUT();
        const analyseurJury = new AnalyseurStatistiquesJury();
        const renduStatsJury = new RenduStatsJury(analyseurJury);
        const parseurBilan = new ParseurBilanHtml(strategie, analyseurJury);
        const clientAjax = new ClientAjaxOge();
        const calculateurParcours = new CalculateurParcours(evaluateur);
        const suiviNotes = new SuiviNouvellesNotes(preferences, () => extraireNomEtudiant(preferences));
        const store = new SemesterStore(
            parseurBilan,
            clientAjax,
            calculateurParcours,
            preferences,
            () => extraireNomEtudiant(preferences),
            suiviNotes
        );
        const historiqueMoyennes = new HistoriqueMoyennes(preferences, () => extraireNomEtudiant(preferences));
        const shell = new OgeShell(store, preferences, historiqueMoyennes);

        void store.syncSilently(false);

        if (window.location.pathname.includes("detailsEtu.xhtml") || document.getElementById("mainFormDetailNote")) {
            DetailsPageView.SetupWithAjaxObserver(shell, preferences, suiviNotes, historiqueMoyennes, store);
            return;
        }

        if (window.location.pathname.includes("absencesEtu.xhtml") || document.getElementById("ficheEtudiantForm")) {
            AbsencesPageView.SetupWithAjaxObserver(store);
            return;
        }

        if (window.location.pathname.includes("bilanEtu.xhtml") || document.getElementById("mainBilanForm")) {
            // Utilise directement Content et MaxGradeDisplay (héritant de MainPageGradeDisplay), issus d'Helix (helix7090)
            const content = new Content(
                strategie,
                new MaxGradeDisplay({
                    strategie,
                    evaluateur,
                    store,
                    shell,
                    preferences,
                    suiviNotes,
                    historiqueMoyennes,
                    analyseurJury,
                    renduStatsJury
                })
            );
            Content.SetupWithAjaxObserver(content);
            return;
        }

        // Pages natives OGE (home, planning, dossier, absences, résultats...) :
        // applique une classe dédiée pour le thème clair/sombre unifié.
        document.body.classList.add("oge-native-page");
        simplifierOngletsSemestresNatifs(document);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", boot, {once: true});
    } else {
        boot();
    }
})();

export {MaxDashboard};
