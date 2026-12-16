/**
 * Utilitaires transverses d'échappement HTML, de manipulation DOM sécurisée
 * et de formatage pour la version Max.
 */

const MOTS_CLES_COMPETENCES: ReadonlyArray<readonly [RegExp, number]> = [
    [/r[ée]aliser/i, 1],
    [/optimiser/i, 2],
    [/administrer/i, 3],
    [/g[ée]rer/i, 4],
    [/conduire/i, 5],
    [/collaborer|travailler/i, 6]
];

/**
 * Échappe les caractères spéciaux HTML (`&`, `<`, `>`, `"`, `'`) pour prévenir toute injection XSS.
 *
 * @param text Chaîne brute potentiellement issue du DOM ou d'une saisie utilisateur.
 */
export function escapeHtml(text: string): string {
    return String(text ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

/**
 * Remplace de manière sûre le contenu d'un élément cible à l'aide de `DOMParser`.
 *
 * @param target Conteneur DOM cible.
 * @param html Fragment HTML à analyser puis injecter.
 */
export function setHtmlContent(target: HTMLElement, html: string): void {
    const doc = target.ownerDocument ?? document;
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const nodes = Array.from(parsed.body.childNodes).map(node =>
        typeof doc.importNode === "function" ? doc.importNode(node, true) : node
    );
    target.replaceChildren(...nodes);
}

/**
 * Normalise les espaces et espaces insécables d'une chaîne extraite du DOM.
 *
 * @param s Chaîne brute éventuelle.
 */
export function cleanText(s: string | null | undefined): string {
    return (s ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Simplifie le libellé complet d'une UE en un intitulé court exploitable dans les cartes.
 *
 * @param rawName Intitulé complet de l'UE.
 * @param fallbackIndex Index de repli si le libellé est vide.
 */
export function simplifyUEName(rawName: string, fallbackIndex: number = 0): string {
    const trimmed = cleanText(rawName);
    let simplified = `UE ${fallbackIndex + 1}`;
    if (trimmed) {
        const withoutPrefix = trimmed.replace(/^UE\s*\d+(?:\.\d+)?\s*(?:[-–—:]\s*)?/i, "").trim();
        const firstWord = (withoutPrefix || trimmed).split(/\s+/)[0]?.replace(/[,:;]$/, "");
        if (firstWord) {
            simplified = firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
        }
    }
    return simplified;
}

/**
 * Formate un coefficient numérique (ou retourne `"1"` si la valeur est absente/invalide).
 *
 * @param value Valeur du coefficient à formater.
 */
export function formatCoeff(value: number | null): string {
    if (value === null || !Number.isFinite(value)) {
        return "1";
    }
    return Number.isInteger(value) ? value.toString() : parseFloat(value.toFixed(2)).toString();
}

/**
 * Déduit le numéro de compétence BUT (1 à 6) à partir du code ou du nom de l'UE.
 *
 * @param ueName Nom complet de l'UE.
 * @param fallbackIndex Index de repli si aucun motif reconnu n'apparaît.
 */
export function inferCompetencyNumber(ueName: string, fallbackIndex: number = 0): number {
    const cleaned = cleanText(ueName);
    const codeMatch = cleaned.match(/UE\s*\d+\s*\.\s*(\d+)/i);
    const codeNum = codeMatch ? parseInt(codeMatch[1], 10) : 0;

    let resultat: number | null = codeNum >= 1 && codeNum <= 6 ? codeNum : null;
    if (resultat === null) {
        const correspondance = MOTS_CLES_COMPETENCES.find(([motif]) => motif.test(cleaned));
        resultat = correspondance ? correspondance[1] : (fallbackIndex % 6) + 1;
    }
    return resultat;
}

/**
 * Simplifie un libellé de semestre OGE complet (ex. `2026/2027-INFO-BUT-2-CDV-Semestre 3`)
 * en un code court lisible (`S3`).
 */
export function formaterLibelleSemestreCourt(libelleComplet: string): string {
    const propre = cleanText(libelleComplet);
    if (!propre) {
        return "";
    }
    const match = propre.match(/(?:Semestre|\bS)\s*0*(\d+)\b/i);
    return match ? `S${parseInt(match[1], 10)}` : propre;
}

/**
 * Formate une liste de libellés de semestres complets en codes courts (`S1`, `S2`…),
 * tout en ajoutant l'année universitaire abrégée en cas de doublon (ex. redoublement).
 */
export function formaterLibellesSemestresCourts(libelles: readonly string[]): string[] {
    const courts = libelles.map(formaterLibelleSemestreCourt);
    const comptes = new Map<string, number>();
    courts.forEach(c => {
        if (c) comptes.set(c, (comptes.get(c) ?? 0) + 1);
    });

    return courts.map((court, idx) => {
        if (!court || (comptes.get(court) ?? 0) <= 1) {
            return court;
        }
        const brut = cleanText(libelles[idx]);
        const matchAnnee = brut.match(/(\d{4})\s*\/\s*(\d{4})/);
        if (matchAnnee) {
            return `${court} (${matchAnnee[1].slice(2)}–${matchAnnee[2].slice(2)})`;
        }
        const matchSimple = brut.match(/\b(20\d{2})\b/);
        return matchSimple ? `${court} (${matchSimple[1].slice(2)})` : court;
    });
}

/**
 * Remplace visuellement les intitulés longs des onglets natifs PrimeFaces (`.ui-tabmenuitem a`)
 * par leur forme courte tout en préservant l'intitulé complet dans `data-oge-full-label` et `title`.
 */
export function simplifierOngletsSemestresNatifs(racine?: ParentNode | null): void {
    const cible = racine ?? (typeof document !== "undefined" ? document : null);
    if (!cible || typeof cible.querySelectorAll !== "function") {
        return;
    }

    const liens = Array.from(cible.querySelectorAll<HTMLElement>(".ui-tabmenuitem a"));
    if (liens.length === 0) {
        return;
    }

    const libellesComplets = liens.map(a =>
        cleanText(a.getAttribute("data-oge-full-label") || a.getAttribute("title") || a.textContent)
    );
    const libellesCourts = formaterLibellesSemestresCourts(libellesComplets);

    liens.forEach((a, idx) => {
        const complet = libellesComplets[idx];
        const court = libellesCourts[idx];
        if (!complet || !court) {
            return;
        }
        a.setAttribute("data-oge-full-label", complet);
        a.setAttribute("title", complet);
        a.setAttribute("aria-label", complet);
        if (cleanText(a.textContent) !== court) {
            a.textContent = court;
        }
    });
}

/** Descripteur d'onglet de semestre court pour le sélecteur de la barre supérieure */
export interface OngletSemestreCourt {
    index: number;
    label: string;
    fullLabel?: string;
    isActive: boolean;
}

/**
 * Génère le HTML du sélecteur de semestres compact destiné à la barre de contrôle supérieure.
 */
export function rendreSelecteurSemestresHtml(
    tabs: readonly OngletSemestreCourt[],
    dataAction: string = "switch-semester"
): string {
    if (tabs.length === 0) {
        return "";
    }

    return `
        <div class="oge-header-view-selector oge-header-semester-selector" role="tablist" aria-label="Semestres">
            ${tabs.map(t => {
                const info = escapeHtml(t.fullLabel ?? t.label);
                return `
                    <button type="button" role="tab" aria-selected="${t.isActive}" class="oge-header-view-btn oge-header-semester-btn ${t.isActive ? "is-active" : ""}" data-action="${escapeHtml(dataAction)}" data-tab-index="${t.index}" title="${info}" aria-label="${info}">
                        ${escapeHtml(t.label)}
                    </button>
                `;
            }).join("")}
        </div>
    `;
}
