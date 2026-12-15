/**
 * Classe `Content` et flux `Setup` / `ProcessSemester` / `Display` reconstruits par rétro-ingénierie
 * depuis `src/Content.ts` de l'extension originale OGE Parser v5.7 créée par Helix (`helix7090`,
 * Chrome Web Store ID: pcojaianimgngpbckoecalcimfppkpcg) — voir README.md (art. L122-6-1 CPI).
 * Étendu par Joachim (`FreezWRLD`) avec `SetupWithAjaxObserver`, `SwitchStrategy` et l'injection
 * de dépendances par constructeur (en remplacement de `src/DependencyInjector.ts` d'Helix).
 */
import {GradeParser} from "../model/parsing/GradeParser";
import {Semestre} from "../model/elements/Semestre";
import {SemesterFactory} from "../model/factories/SemesterFactory";
import {IGradeCalculationStrategy} from "../model/strategies/IGradeCalculationStrategy";
import {OriginCalculationStrategy} from "../model/strategies/OriginCalculationStrategy";
import {GradeDisplay} from "../view/GradeDisplay";
import {MainPageGradeDisplay} from "../view/MainPageGradeDisplay";

import {ViewParser} from "../model/parsing/ViewParser";

/**
 * Orchestrateur principal de parsing et d'affichage pour OGE Parser
 */
export class Content {
    /**
     * Observe les rechargements AJAX PrimeFaces sur #mainBilanForm et relance le setup
     */
    public static SetupWithAjaxObserver(content: Content, shouldRun?: () => boolean): void {
        let isRefreshing = false;
        const runSetup = (): void => {
            if (isRefreshing || (shouldRun && !shouldRun())) return;
            isRefreshing = true;
            try {
                ViewParser.Reset();
                content.Setup();
            } finally {
                isRefreshing = false;
            }
        };

        runSetup();

        const observeTarget = document.querySelector(".layout-content") ?? document.body;
        if (observeTarget && typeof MutationObserver !== "undefined") {
            let debounceTimer: number | undefined;
            const observer = new MutationObserver((mutations) => {
                if (isRefreshing || (shouldRun && !shouldRun())) return;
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
                if (!hasNewTables) return;

                window.clearTimeout(debounceTimer);
                debounceTimer = window.setTimeout(() => runSetup(), 80);
            });
            observer.observe(observeTarget, {childList: true, subtree: true});
        }
    }
    private strategy: IGradeCalculationStrategy;
    private readonly gradeDisplay: GradeDisplay;
    private semester: Semestre | null = null;

    public constructor(
        strategy: IGradeCalculationStrategy = new OriginCalculationStrategy(),
        gradeDisplay: GradeDisplay = new MainPageGradeDisplay()
    ) {
        this.strategy = strategy;
        this.gradeDisplay = gradeDisplay;
    }

    /** Démarre le traitement de la page */
    public Setup(): Semestre {
        this.semester = this.ProcessSemester();
        this.Display(this.semester);
        return this.semester;
    }

    /** Récupère le semestre actuel parsé */
    public get Semester(): Semestre | null {
        return this.semester;
    }

    /** Permet de basculer la stratégie de calcul en temps réel et de rafraîchir l'affichage */
    public SwitchStrategy(newStrategy: IGradeCalculationStrategy): void {
        this.strategy = newStrategy;
        if (this.semester) {
            this.semester.Strategy = newStrategy;
            if (this.gradeDisplay.UpdateGrades) {
                this.gradeDisplay.UpdateGrades(this.semester);
            } else {
                this.gradeDisplay.DisplayGrades(this.semester);
            }
        }
    }

    private ProcessSemester(): Semestre {
        GradeParser.Reset();
        return new SemesterFactory(this.strategy).GetSemester();
    }

    private Display(semester: Semestre): void {
        this.gradeDisplay.DisplayWarning();
        this.gradeDisplay.DisplayGrades(semester);
    }
}
