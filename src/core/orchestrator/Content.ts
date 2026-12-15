/**
 * Classe `Content` et flux `Setup` / `ProcessSemester` / `Display` reconstruits par rétro-ingénierie
 * depuis `src/Content.ts` de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendu par Joachim (`FreezWRLD`) avec `SetupWithAjaxObserver` et l'injection de dépendances
 * (`IUECalculationStrategy`, `GradeDisplay`, `IGradeParser`) par constructeur.
 */
import {GradeParser} from "../model/parsing/GradeParser";
import {IGradeParser} from "../model/parsing/IGradeParser";
import {Semestre} from "../model/elements/Semestre";
import {SemesterFactory} from "../model/factories/SemesterFactory";
import {IUECalculationStrategy} from "../model/strategies/IUECalculationStrategy";
import {StrategieCalculPolesBUT} from "../model/strategies/StrategieCalculPolesBUT";
import {GradeDisplay} from "../view/GradeDisplay";
import {MainPageGradeDisplay} from "../view/MainPageGradeDisplay";

/**
 * Orchestrateur principal de parsing et d'affichage pour OGE Parser.
 */
export class Content {
    private readonly strategy: IUECalculationStrategy;
    private readonly gradeDisplay: GradeDisplay;
    private readonly creerGradeParser: () => IGradeParser;

    /**
     * Crée l'orchestrateur avec ses dépendances injectées.
     *
     * @param strategy Stratégie de calcul des moyennes d'UE.
     * @param gradeDisplay Gestionnaire d'affichage des résultats.
     * @param creerGradeParser Fabrique retournant un analyseur `IGradeParser` frais à chaque passe.
     */
    public constructor(
        strategy: IUECalculationStrategy = new StrategieCalculPolesBUT(),
        gradeDisplay: GradeDisplay = new MainPageGradeDisplay(),
        creerGradeParser: () => IGradeParser = () => new GradeParser()
    ) {
        this.strategy = strategy;
        this.gradeDisplay = gradeDisplay;
        this.creerGradeParser = creerGradeParser;
    }

    /**
     * Observe les rechargements AJAX PrimeFaces sur `#mainBilanForm` et relance le setup.
     */
    public static SetupWithAjaxObserver(content: Content, shouldRun?: () => boolean): void {
        let isRefreshing = false;
        const runSetup = (): void => {
            if (!isRefreshing && (!shouldRun || shouldRun())) {
                isRefreshing = true;
                try {
                    content.Setup();
                } finally {
                    isRefreshing = false;
                }
            }
        };

        runSetup();

        const observeTarget = document.querySelector(".layout-content") ?? document.body;
        if (observeTarget && typeof MutationObserver !== "undefined") {
            let debounceTimer: number | undefined;
            const observer = new MutationObserver((mutations) => {
                if (!isRefreshing && (!shouldRun || shouldRun())) {
                    const hasNewTables = mutations.some((m) => {
                        if (m.target instanceof HTMLElement && m.target.closest("#oge-max-root, #oge-shell-root, #oge-header-view-selector, #oge-floating-layer")) {
                            return false;
                        }
                        return Array.from(m.addedNodes).some((n) =>
                            n instanceof HTMLElement
                            && !n.closest("#oge-max-root, #oge-shell-root, #oge-header-view-selector, #oge-floating-layer")
                            && (n.tagName === "TABLE" || n.querySelector("table") !== null)
                        );
                    });
                    if (hasNewTables) {
                        window.clearTimeout(debounceTimer);
                        debounceTimer = window.setTimeout(() => runSetup(), 80);
                    }
                }
            });
            observer.observe(observeTarget, {childList: true, subtree: true});
        }
    }

    /** Démarre le traitement de la page */
    public Setup(): Semestre {
        const semester = this.ProcessSemester();
        this.Display(semester);
        return semester;
    }

    private ProcessSemester(): Semestre {
        return new SemesterFactory(this.creerGradeParser(), this.strategy).GetSemester();
    }

    private Display(semester: Semestre): void {
        this.gradeDisplay.DisplayWarning();
        this.gradeDisplay.DisplayGrades(semester);
    }
}
