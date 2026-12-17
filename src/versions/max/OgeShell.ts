/**
 * Enveloppe de navigation supérieure et menu latéral unifiés sur toutes les pages OGE.
 */
import {cleanText, escapeHtml, setHtmlContent} from "./DomUtils";
import {OgeTheme, ThemePreference} from "./OgeTheme";
import {SemesterStore} from "./SemesterStore";
import {renderJourneySection} from "./JourneyRenderer";
import {HistoriqueMoyennes} from "./services/HistoriqueMoyennes";
import {CLES_STOCKAGE, IPreferencesStockage} from "./storage/PreferencesStockage";
import {rendreTimelineEvolution} from "./views/RenduTimelineEvolution";

/** Lien de navigation extrait du menu OGE natif */
export interface ShellLink {
    label: string;
    href: string;
    pathKey: string;
    icon: ShellIconName;
}

/** Métadonnées étudiant et navigation affichées dans l'en-tête */
export interface ShellMetadata {
    student: string;
    photo: string | null;
    links: ShellLink[];
    helpUrl: string | null;
    hasLogout: boolean;
}

type ShellIconName = "home" | "calendar" | "person" | "clock" | "grid" | "hex" | "seal" | "bug" | "help" | "power" | "close" | "refresh" | "chart";

const EXTENSION_ISSUES_URL = "https://github.com/FreezWRLD/ogeparser/issues";

const ICONS: Record<ShellIconName, string> = {
    home: '<path d="M4 10.5L12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    person: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20c1.2-3.6 4-5 7-5s5.8 1.4 7 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    hex: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z"/>',
    seal: '<path d="M12 3l2.2 1.6 2.7-.2.9 2.6 2.3 1.4-.8 2.6.8 2.6-2.3 1.4-.9 2.6-2.7-.2L12 21l-2.2-1.6-2.7.2-.9-2.6-2.3-1.4.8-2.6-.8-2.6 2.3-1.4.9-2.6 2.7.2z"/><path d="M9 12l2 2 4-4"/>',
    bug: '<path d="M8 7a4 4 0 0 1 8 0"/><path d="M6 12h12"/><path d="M7 9l-2-2m12 2l2-2M7 16l-2 2m12-2l2 2"/><rect x="8" y="7" width="8" height="12" rx="4"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.3"/><path d="M12 16.8h.01"/>',
    power: '<path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
    chart: '<path d="M4 19h16"/><path d="M7 15v-4"/><path d="M12 15V7"/><path d="M17 15v-6"/>'
};

const ICONES_PAR_URL: ReadonlyArray<readonly [RegExp, ShellIconName]> = [
    [/home/i, "home"],
    [/planning/i, "calendar"],
    [/dossier/i, "person"],
    [/absence/i, "clock"],
    [/details/i, "grid"],
    [/bilan/i, "hex"],
    [/resultat/i, "seal"]
];

function renderIcon(name: ShellIconName, cls: string = ""): string {
    return `<svg class="oge-ico${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

function titleCase(s: string): string {
    return (s || "").toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}

function initials(s: string): string {
    return (s || "").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "OG";
}

function inferIcon(href: string): ShellIconName {
    const correspondance = ICONES_PAR_URL.find(([motif]) => motif.test(href));
    return correspondance ? correspondance[1] : "grid";
}

function getPathKey(urlOrHref: string): string {
    try {
        const u = new URL(urlOrHref, window.location.href);
        return u.pathname.toLowerCase();
    } catch {
        return urlOrHref.toLowerCase();
    }
}

/**
 * Extrait le nom de l'étudiant connecté depuis le DOM OGE ou depuis le cache du shell,
 * sans nécessiter d'instancier `OgeShell`.
 */
export function extraireNomEtudiant(stockage?: IPreferencesStockage, doc: Document | undefined = typeof document !== "undefined" ? document : undefined): string {
    const domStudent = cleanText(doc?.querySelector(".profile-name")?.textContent);
    if (domStudent) {
        return domStudent;
    }
    const cached = stockage?.lireJson<Partial<ShellMetadata>>(CLES_STOCKAGE.cacheShell);
    return cached?.student || "etudiant";
}

/**
 * Barre de navigation supérieure et menu latéral/feuille unifiés sur toutes les pages d'OGE.
 * Remplace l'ancien menu OGE (#menuform / .layout-topbar) tout en conservant ses liens et actions.
 */
export class OgeShell {
    private readonly ROOT_ID = "oge-shell-root";
    private readonly store: SemesterStore;
    private readonly stockage: IPreferencesStockage;
    private readonly historiqueMoyennes?: HistoriqueMoyennes;
    private metadata: ShellMetadata;
    private isSheetOpen: boolean = false;
    private isStatsOpen: boolean = false;
    private semesterHtml: string = "";
    private semesterBinder: ((container: HTMLElement) => void) | null = null;
    private rightHtml: string = "";
    private rightBinder: ((container: HTMLElement) => void) | null = null;
    private statsHtmlProvider: (() => string) | null = null;
    private statsBinder: ((container: HTMLElement) => void) | null = null;

    /**
     * Crée et monte l'enveloppe unifiée OGE Max avec ses dépendances injectées.
     *
     * @param store Gestionnaire multi-semestres.
     * @param stockage Abstraction de stockage local.
     * @param historiqueMoyennes Historique optionnel pour la timeline dans Stats.
     */
    public constructor(store: SemesterStore, stockage: IPreferencesStockage, historiqueMoyennes?: HistoriqueMoyennes) {
        this.store = store;
        this.stockage = stockage;
        this.historiqueMoyennes = historiqueMoyennes;
        this.metadata = this.collectMetadata();
        this.mount();
        OgeTheme.onChange(() => {
            this.renderThemeControls();
            if (this.isSheetOpen) this.renderSheet();
        });
        this.store.onChange(() => {
            if (this.isStatsOpen) this.renderStatsOverlay();
        });
    }

    /** Retourne le nom de l'étudiant détecté */
    public get StudentName(): string {
        return this.metadata.student || "etudiant";
    }

    /** Définit le sélecteur de semestres affiché dans la barre de contrôle supérieure */
    public setSemesterControls(html: string, binder?: (container: HTMLElement) => void): void {
        this.semesterHtml = html;
        this.semesterBinder = binder ?? null;
        this.renderSemesterControls();
        this.syncHeaderHeight();
    }

    /** Définit les contrôles affichés à droite de la barre supérieure */
    public setRightControls(html: string, binder?: (container: HTMLElement) => void): void {
        this.rightHtml = html;
        this.rightBinder = binder ?? null;
        this.renderRightControls();
        this.renderThemeControls();
        this.syncHeaderHeight();
    }

    /** Définit le fournisseur de contenu et d'événements de la modale Parcours */
    public setStatsProvider(provider: () => string, binder?: (container: HTMLElement) => void): void {
        this.statsHtmlProvider = provider;
        this.statsBinder = binder ?? null;
        if (this.isStatsOpen) this.renderStatsOverlay();
    }

    /** Ferme la modale des statistiques de parcours */
    public closeStats(): void {
        if (this.isStatsOpen) {
            this.isStatsOpen = false;
            this.syncStatsButtonState();
            this.renderStatsOverlay();
        }
    }

    /** Réanalyse les métadonnées de navigation dans la page OGE courante */
    public refreshMetadata(): void {
        this.metadata = this.collectMetadata();
        this.renderNav();
        if (this.isSheetOpen) this.renderSheet();
    }

    private collectMetadata(): ShellMetadata {
        const cached = this.stockage.lireJson<Partial<ShellMetadata>>(CLES_STOCKAGE.cacheShell) ?? {};

        const domStudent = cleanText(document.querySelector(".profile-name")?.textContent);
        const domPhoto = (document.querySelector(".profile-item img") as HTMLImageElement | null)?.src || null;
        const domHelp = (document.querySelector('a[href*="glpi"]') as HTMLAnchorElement | null)?.href || null;
        const domLogout = Boolean(document.querySelector("a.deco"));

        const links: ShellLink[] = [];
        const seen = new Set<string>();

        const addLink = (label: string, rawHref: string | null) => {
            if (rawHref && rawHref !== "#") {
                let abs = rawHref;
                try {
                    abs = new URL(rawHref, document.baseURI).href;
                } catch {
                    // Conserve le chemin relatif si l'URL n'est pas absolue
                }
                const pathKey = getPathKey(abs);
                if (!seen.has(pathKey)) {
                    seen.add(pathKey);
                    links.push({
                        label: cleanText(label).replace(/^-\s*/, ""),
                        href: abs,
                        pathKey,
                        icon: inferIcon(abs)
                    });
                }
            }
        };

        const homeLink = document.querySelector(".sidebar-logo a[href]") as HTMLAnchorElement | null;
        if (homeLink) {
            addLink("Accueil", homeLink.getAttribute("href"));
        }

        document.querySelectorAll("#menuform a[href]").forEach(a => {
            const href = a.getAttribute("href");
            const label = cleanText(a.textContent).replace(/^-\s*/, "");
            if (label && href && href !== "#") {
                addLink(label, href);
            }
        });

        const finalLinks = links.length > 0 ? links : (Array.isArray(cached.links) ? cached.links : []);
        const meta: ShellMetadata = {
            student: domStudent || cached.student || "Étudiant",
            photo: domPhoto || cached.photo || null,
            links: finalLinks,
            helpUrl: domHelp || cached.helpUrl || null,
            hasLogout: domLogout || Boolean(cached.hasLogout)
        };

        this.stockage.ecrireJson(CLES_STOCKAGE.cacheShell, meta);
        return meta;
    }

    private mount(): void {
        document.body.classList.add("oge-shell-active");
        document.documentElement.style.setProperty("--oge-header-height", "54px");

        let root = document.getElementById(this.ROOT_ID);
        if (!root) {
            root = document.createElement("div");
            root.id = this.ROOT_ID;
            document.body.appendChild(root);
        }

        setHtmlContent(root, `
            <header class="oge-shell-nav" id="oge-shell-nav" aria-label="Navigation OGE"></header>
            <div class="oge-shell-sheet-slot" id="oge-shell-sheet-slot"></div>
            <div class="oge-stats-overlay-slot" id="oge-stats-overlay-slot"></div>
        `);

        this.renderNav();
        this.renderSheet();
        this.renderStatsOverlay();
        this.bindGlobalKeys();
        this.observeHeaderResize();
    }

    private syncHeaderHeight(): void {
        const nav = document.getElementById("oge-shell-nav");
        const height = nav && typeof nav.offsetHeight === "number" ? nav.offsetHeight : 0;
        if (height > 0) {
            document.documentElement.style.setProperty("--oge-header-height", `${height}px`);
        }
    }

    private observeHeaderResize(): void {
        const nav = document.getElementById("oge-shell-nav");
        if (!nav || typeof ResizeObserver === "undefined") {
            return;
        }
        const observer = new ResizeObserver(() => this.syncHeaderHeight());
        observer.observe(nav);
    }

    private renderNav(): void {
        const nav = document.getElementById("oge-shell-nav");
        if (nav) {
            const name = titleCase(this.metadata.student);
            const photo = this.metadata.photo
                ? `<img src="${escapeHtml(this.metadata.photo)}" alt="">`
                : "";

            setHtmlContent(nav, `
                <div class="oge-shell-nav-left">
                    <button type="button" class="oge-shell-avatar-btn" id="oge-shell-menu-btn" aria-label="Ouvrir le menu" aria-expanded="${this.isSheetOpen}" title="Menu OGE">
                        <span class="oge-shell-avatar">${photo || escapeHtml(initials(name))}</span>
                    </button>
                    <button type="button" class="oge-shell-stats-btn ${this.isStatsOpen ? "is-active" : ""}" id="oge-shell-stats-btn" aria-label="Parcours et statistiques" aria-pressed="${this.isStatsOpen}" title="Parcours & comparaisons entre semestres">
                        ${renderIcon("chart")}
                        <span class="oge-shell-stats-label">Stats</span>
                    </button>
                </div>
                <div class="oge-shell-semester-controls" id="oge-shell-semester-controls"></div>
                <div class="oge-shell-nav-right" id="oge-shell-nav-right">
                    <div class="oge-shell-right-controls" id="oge-shell-right-controls"></div>
                    <div class="oge-shell-theme-controls" id="oge-shell-theme-controls"></div>
                </div>
            `);

            const menuBtn = document.getElementById("oge-shell-menu-btn");
            if (menuBtn) {
                menuBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.isSheetOpen = !this.isSheetOpen;
                    menuBtn.setAttribute("aria-expanded", String(this.isSheetOpen));
                    this.renderSheet();
                };
            }

            const statsBtn = document.getElementById("oge-shell-stats-btn");
            if (statsBtn) {
                statsBtn.onclick = (e) => {
                    e.stopPropagation();
                    this.isStatsOpen = !this.isStatsOpen;
                    this.syncStatsButtonState();
                    this.renderStatsOverlay();
                };
            }

            const avatarImg = nav.querySelector(".oge-shell-avatar img") as HTMLImageElement | null;
            if (avatarImg) {
                avatarImg.onerror = () => {
                    const parent = avatarImg.parentElement;
                    avatarImg.remove();
                    if (parent) parent.textContent = initials(name);
                };
            }

            this.renderSemesterControls();
            this.renderRightControls();
            this.renderThemeControls();
            this.syncHeaderHeight();
        }
    }

    private syncStatsButtonState(): void {
        const statsBtn = document.getElementById("oge-shell-stats-btn");
        if (statsBtn) {
            statsBtn.classList.toggle("is-active", this.isStatsOpen);
            statsBtn.setAttribute("aria-pressed", String(this.isStatsOpen));
        }
    }

    private ensureRightControlsMounted(): void {
        const semesterControls = document.getElementById("oge-shell-semester-controls");
        if (semesterControls && this.semesterHtml && semesterControls.childElementCount === 0) {
            this.renderSemesterControls();
        }
        const rightControls = document.getElementById("oge-shell-right-controls");
        if (rightControls && this.rightHtml && rightControls.childElementCount === 0) {
            this.renderRightControls();
        }
    }

    private renderSemesterControls(): void {
        const semesterControls = document.getElementById("oge-shell-semester-controls");
        if (semesterControls) {
            setHtmlContent(semesterControls, this.semesterHtml);
            if (this.semesterBinder) {
                this.semesterBinder(semesterControls);
            }
        }
    }

    private renderRightControls(): void {
        const rightControls = document.getElementById("oge-shell-right-controls");
        if (rightControls) {
            setHtmlContent(rightControls, this.rightHtml);
            if (this.rightBinder) {
                this.rightBinder(rightControls);
            }
        }
    }

    private renderThemeControls(): void {
        this.ensureRightControlsMounted();
        const themeContainer = document.getElementById("oge-shell-theme-controls");
        if (!themeContainer) return;

        const resolved = OgeTheme.resolve();
        const existingBtns = Array.from(themeContainer.querySelectorAll<HTMLElement>("[data-oge-quick-theme]"));
        if (existingBtns.length === 2) {
            existingBtns.forEach(btn => {
                const isActive = btn.dataset.ogeQuickTheme === resolved;
                btn.classList.toggle("is-active", isActive);
                btn.setAttribute("aria-checked", String(isActive));
            });
            return;
        }

        setHtmlContent(themeContainer, `
            <div class="oge-header-view-selector oge-header-theme-selector" role="radiogroup" aria-label="Thème" title="Basculer entre le thème clair et sombre">
                <button type="button" role="radio" aria-checked="${resolved === "light"}" class="oge-header-view-btn ${resolved === "light" ? "is-active" : ""}" data-oge-quick-theme="light">Clair</button>
                <button type="button" role="radio" aria-checked="${resolved === "dark"}" class="oge-header-view-btn ${resolved === "dark" ? "is-active" : ""}" data-oge-quick-theme="dark">Sombre</button>
            </div>
        `);
        themeContainer.querySelectorAll<HTMLElement>("[data-oge-quick-theme]").forEach(btn => {
            btn.onclick = () => {
                const t = btn.dataset.ogeQuickTheme;
                if (t === "light" || t === "dark") {
                    OgeTheme.setPreference(t);
                }
            };
        });
    }

    private renderStatsOverlay(): void {
        const slot = document.getElementById("oge-stats-overlay-slot");
        if (slot) {
            if (!this.isStatsOpen) {
                setHtmlContent(slot, "");
            } else {
                const store = this.store;
                const activeTitle = store.Tabs[store.ActiveIndex]?.title ?? "";
                const timelineHtml = this.historiqueMoyennes && activeTitle
                    ? rendreTimelineEvolution(
                        this.historiqueMoyennes.construireTimeline(activeTitle),
                        {repliable: false, compact: true}
                    )
                    : undefined;
                const bodyHtml = this.statsHtmlProvider
                    ? this.statsHtmlProvider()
                    : renderJourneySection(
                        store.computeJourney(),
                        store.Tabs,
                        store.ActiveIndex,
                        store.IsSyncing,
                        store.Tabs.some(t => !store.hasFullDetails(store.CachedSemesters[t.title])),
                        timelineHtml
                    );

                setHtmlContent(slot, `
                    <div class="oge-stats-overlay" id="oge-stats-overlay">
                        <div class="oge-stats-modal" role="dialog" aria-modal="true" aria-label="Parcours et comparaisons">
                            <button type="button" class="oge-stats-close-btn" id="oge-stats-close-btn" aria-label="Fermer les statistiques">
                                ${renderIcon("close")}
                            </button>
                            <div class="oge-stats-modal-body" id="oge-stats-modal-body">
                                ${bodyHtml}
                            </div>
                        </div>
                    </div>
                `);

                const overlay = document.getElementById("oge-stats-overlay");
                const closeBtn = document.getElementById("oge-stats-close-btn");
                const modalBody = document.getElementById("oge-stats-modal-body");

                if (overlay) {
                    overlay.onclick = (e) => {
                        if (e.target === overlay) this.closeStats();
                    };
                }
                if (closeBtn) {
                    closeBtn.onclick = () => this.closeStats();
                }
                if (modalBody) {
                    if (this.statsBinder) {
                        this.statsBinder(modalBody);
                    } else {
                        const syncBtn = modalBody.querySelector('[data-action="sync-missing"]') as HTMLElement | null;
                        if (syncBtn) syncBtn.onclick = () => void store.syncSilently(false);
                        modalBody.querySelectorAll<HTMLElement>('[data-action="switch-semester"]').forEach(btn => {
                            btn.onclick = () => {
                                const bilanLink = this.metadata.links.find(l => /bilan/i.test(l.pathKey));
                                if (bilanLink) window.location.href = bilanLink.href;
                            };
                        });
                    }
                }
            }
        }
    }

    private renderSheet(): void {
        const menuBtn = document.getElementById("oge-shell-menu-btn");
        if (menuBtn) {
            menuBtn.setAttribute("aria-expanded", String(this.isSheetOpen));
        }
        const slot = document.getElementById("oge-shell-sheet-slot");
        if (slot) {
            const name = titleCase(this.metadata.student);
            const curPath = window.location.pathname.toLowerCase();
            const themePref = OgeTheme.getPreference();
            const photo = this.metadata.photo
                ? `<img src="${escapeHtml(this.metadata.photo)}" alt="">`
                : "";

            const navLinksHtml = this.metadata.links.map(l => {
                const isCurrent = l.pathKey === curPath;
                return `
                    <a class="oge-sheet-row ${isCurrent ? "is-current" : ""}" href="${escapeHtml(l.href)}"${isCurrent ? ' aria-current="page"' : ""}>
                        ${renderIcon(l.icon)}
                        <span>${escapeHtml(l.label)}</span>
                        ${isCurrent ? '<em>ici</em>' : ""}
                    </a>
                `;
            }).join("");

            const themeModes: [ThemePreference, string][] = [
                ["auto", "Auto"],
                ["dark", "Sombre"],
                ["light", "Clair"]
            ];

            setHtmlContent(slot, `
                <div class="oge-sheet-layer ${this.isSheetOpen ? "is-open" : ""}" id="oge-shell-sheet-layer">
                    <div class="oge-sheet" role="dialog" aria-modal="true" aria-label="Menu OGE" tabindex="-1">
                        <div class="oge-sheet-grab" aria-hidden="true"></div>
                        <div class="oge-sheet-who">
                            <span class="oge-shell-avatar oge-shell-avatar-lg">${photo || escapeHtml(initials(name))}</span>
                            <div class="oge-sheet-who-text">
                                <div class="oge-sheet-who-name">${escapeHtml(name)}</div>
                                <div class="oge-sheet-who-sub">OGE · IUT de Dijon</div>
                            </div>
                            <button type="button" class="oge-sheet-close-btn" id="oge-shell-close-btn" aria-label="Fermer le menu">
                                ${renderIcon("close")}
                            </button>
                        </div>

                        ${navLinksHtml ? `<div class="oge-sheet-group">${navLinksHtml}</div>` : ""}

                        <div class="oge-sheet-group oge-sheet-group-pad">
                            <div class="oge-sheet-setting-row">
                                <span class="oge-sheet-setting-label">Apparence</span>
                                <div class="oge-sheet-seg" role="radiogroup" aria-label="Apparence">
                                    ${themeModes.map(([val, label]) => `
                                        <button type="button" role="radio" aria-checked="${themePref === val}" class="oge-sheet-seg-btn ${themePref === val ? "is-on" : ""}" data-oge-theme-pref="${val}">${label}</button>
                                    `).join("")}
                                </div>
                            </div>
                        </div>

                        <div class="oge-sheet-group">
                            <a class="oge-sheet-row" href="${EXTENSION_ISSUES_URL}" target="_blank" rel="noopener">
                                ${renderIcon("bug")}
                                <span>Signaler un bug (Extension)</span>
                            </a>
                            ${this.metadata.helpUrl ? `
                                <a class="oge-sheet-row" href="${escapeHtml(this.metadata.helpUrl)}" target="_blank" rel="noopener">
                                    ${renderIcon("help")}
                                    <span>Signaler un bug (OGE)</span>
                                </a>
                            ` : ""}
                        </div>

                        ${this.metadata.hasLogout ? `
                            <div class="oge-sheet-group">
                                <button type="button" class="oge-sheet-row is-danger" id="oge-shell-logout-btn">
                                    ${renderIcon("power")}
                                    <span>Se déconnecter</span>
                                </button>
                            </div>
                        ` : ""}
                    </div>
                </div>
            `);

            const layer = document.getElementById("oge-shell-sheet-layer");
            const sheet = layer?.querySelector(".oge-sheet") as HTMLElement | null;
            const closeBtn = document.getElementById("oge-shell-close-btn");

            if (layer) {
                layer.onclick = (e) => {
                    if (e.target === layer) {
                        this.isSheetOpen = false;
                        this.renderSheet();
                    }
                };
            }
            if (closeBtn) {
                closeBtn.onclick = () => {
                    this.isSheetOpen = false;
                    this.renderSheet();
                };
            }

            slot.querySelectorAll<HTMLElement>("[data-oge-theme-pref]").forEach(btn => {
                btn.onclick = () => {
                    const val = btn.dataset.ogeThemePref as ThemePreference;
                    if (val === "auto" || val === "dark" || val === "light") {
                        OgeTheme.setPreference(val);
                    }
                };
            });

            const logoutBtn = document.getElementById("oge-shell-logout-btn");
            if (logoutBtn) {
                logoutBtn.onclick = () => {
                    const nativeLogout = document.querySelector("a.deco") as HTMLElement | null;
                    nativeLogout?.click();
                };
            }

            const sheetImg = slot.querySelector(".oge-shell-avatar img") as HTMLImageElement | null;
            if (sheetImg) {
                sheetImg.onerror = () => {
                    const parent = sheetImg.parentElement;
                    sheetImg.remove();
                    if (parent) parent.textContent = initials(name);
                };
            }

            if (this.isSheetOpen && sheet) {
                window.setTimeout(() => sheet.focus({preventScroll: true}), 20);
            }
        }
    }

    private bindGlobalKeys(): void {
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                if (this.isStatsOpen) {
                    this.isStatsOpen = false;
                    this.syncStatsButtonState();
                    this.renderStatsOverlay();
                } else if (this.isSheetOpen) {
                    this.isSheetOpen = false;
                    this.renderSheet();
                }
            }
        });
    }
}
