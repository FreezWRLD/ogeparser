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
