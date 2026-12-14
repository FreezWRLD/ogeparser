export function escapeHtml(text: string): string {
    return String(text ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function setHtmlContent(target: HTMLElement, html: string): void {
    const parsed = new DOMParser().parseFromString(html, "text/html");
    target.replaceChildren(...Array.from(parsed.body.childNodes));
}

export function cleanText(s: string | null | undefined): string {
    return (s ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}

export function simplifyUEName(rawName: string, fallbackIndex: number = 0): string {
    const trimmed = cleanText(rawName);
    if (!trimmed) return `UE ${fallbackIndex + 1}`;
    const withoutPrefix = trimmed.replace(/^UE\s*\d+(?:\.\d+)?\s*(?:[-–—:]\s*)?/i, "").trim();
    const firstWord = (withoutPrefix || trimmed).split(/\s+/)[0]?.replace(/[,:;]$/, "");
    return firstWord ? firstWord.charAt(0).toUpperCase() + firstWord.slice(1) : `UE ${fallbackIndex + 1}`;
}

export function formatCoeff(value: number): string {
    if (isNaN(value)) return "1";
    return Number.isInteger(value) ? value.toString() : parseFloat(value.toFixed(2)).toString();
}

export function inferCompetencyNumber(ueName: string, fallbackIndex: number = 0): number {
    const cleaned = cleanText(ueName);
    const codeMatch = cleaned.match(/UE\s*\d+\s*\.\s*(\d+)/i);
    if (codeMatch) {
        const n = parseInt(codeMatch[1], 10);
        if (n >= 1 && n <= 6) return n;
    }
    if (/r[ée]aliser/i.test(cleaned)) return 1;
    if (/optimiser/i.test(cleaned)) return 2;
    if (/administrer/i.test(cleaned)) return 3;
    if (/g[ée]rer/i.test(cleaned)) return 4;
    if (/conduire/i.test(cleaned)) return 5;
    if (/collaborer|travailler/i.test(cleaned)) return 6;
    return (fallbackIndex % 6) + 1;
}
