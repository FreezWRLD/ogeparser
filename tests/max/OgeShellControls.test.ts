import test from "node:test";
import assert from "node:assert/strict";
import {setHtmlContent} from "../../src/versions/max/DomUtils";
import {OgeShell} from "../../src/versions/max/OgeShell";
import {OgeTheme} from "../../src/versions/max/OgeTheme";
import {SemesterStore} from "../../src/versions/max/SemesterStore";
import {IPreferencesStockage} from "../../src/versions/max/storage/PreferencesStockage";

class MiniClassList {
    private readonly set = new Set<string>();

    public constructor(raw: string = "") {
        raw.split(/\s+/).filter(Boolean).forEach(c => this.set.add(c));
    }

    public add(...tokens: string[]): void {
        tokens.forEach(t => this.set.add(t));
    }

    public remove(...tokens: string[]): void {
        tokens.forEach(t => this.set.delete(t));
    }

    public toggle(token: string, force?: boolean): boolean {
        const shouldHave = force !== undefined ? force : !this.set.has(token);
        if (shouldHave) this.set.add(token);
        else this.set.delete(token);
        return shouldHave;
    }

    public contains(token: string): boolean {
        return this.set.has(token);
    }

    public toString(): string {
        return Array.from(this.set).join(" ");
    }
}

class MiniElement {
    public tagName: string;
    public id: string = "";
    public classList: MiniClassList = new MiniClassList();
    public dataset: Record<string, string> = {};
    public attributes = new Map<string, string>();
    public style = {setProperty: () => {}, display: ""};
    public children: MiniElement[] = [];
    public childNodes: MiniElement[] = [];
    public parentElement: MiniElement | null = null;
    public ownerDocument: MiniDocument;
    public onclick: ((e: {stopPropagation: () => void; target: unknown}) => void) | null = null;
    public textContent: string = "";

    public constructor(tag: string, ownerDocument: MiniDocument) {
        this.tagName = tag.toUpperCase();
        this.ownerDocument = ownerDocument;
    }

    public get childElementCount(): number {
        return this.children.length;
    }

    public appendChild(child: MiniElement): MiniElement {
        child.parentElement = this;
        child.ownerDocument = this.ownerDocument;
        this.children.push(child);
        this.childNodes.push(child);
        return child;
    }

    public replaceChildren(...nodes: MiniElement[]): void {
        this.children = [];
        this.childNodes = [];
        for (const n of nodes) {
            this.appendChild(n);
        }
    }

    public setAttribute(k: string, v: string): void {
        this.attributes.set(k, v);
        if (k === "id") this.id = v;
        if (k === "class") this.classList = new MiniClassList(v);
        if (k.startsWith("data-")) {
            const camel = k.slice(5).replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase());
            this.dataset[camel] = v;
        }
    }

    public getAttribute(k: string): string | null {
        return this.attributes.get(k) ?? null;
    }

    public cloneNode(deep: boolean = false): MiniElement {
        const copy = new MiniElement(this.tagName, this.ownerDocument);
        copy.id = this.id;
        copy.textContent = this.textContent;
        copy.classList = new MiniClassList(this.classList.toString());
        copy.dataset = {...this.dataset};
        copy.attributes = new Map(this.attributes);
        if (deep) {
            for (const c of this.children) {
                copy.appendChild(c.cloneNode(true));
            }
        }
        return copy;
    }

    public getElementById(id: string): MiniElement | null {
        if (this.id === id) return this;
        for (const c of this.children) {
            const found = c.getElementById(id);
            if (found) return found;
        }
        return null;
    }

    public querySelectorAll(selector: string): MiniElement[] {
        const res: MiniElement[] = [];
        const walk = (el: MiniElement): void => {
            for (const c of el.children) {
                if (selector === "[data-oge-quick-theme]" && c.attributes.has("data-oge-quick-theme")) {
                    res.push(c);
                } else if (selector === "[data-oge-theme-pref]" && c.attributes.has("data-oge-theme-pref")) {
                    res.push(c);
                } else if (selector.startsWith("#") && c.id === selector.slice(1)) {
                    res.push(c);
                }
                walk(c);
            }
        };
        walk(this);
        return res;
    }

    public querySelector(selector: string): MiniElement | null {
        return this.querySelectorAll(selector)[0] ?? null;
    }
}

class MiniDocument {
    public readonly documentElement: MiniElement;
    public readonly body: MiniElement;
    public baseURI = "https://example.local/oge/";
    public importNodeCalls = 0;

    public constructor() {
        this.documentElement = new MiniElement("html", this);
        this.body = new MiniElement("body", this);
        this.documentElement.appendChild(this.body);
    }

    public createElement(tag: string): MiniElement {
        return new MiniElement(tag, this);
    }

    public importNode(node: MiniElement, deep: boolean): MiniElement {
        this.importNodeCalls++;
        const imported = node.cloneNode(deep);
        const setOwner = (el: MiniElement) => {
            el.ownerDocument = this;
            el.children.forEach(setOwner);
        };
        setOwner(imported);
        return imported;
    }

    public getElementById(id: string): MiniElement | null {
        return this.body.getElementById(id);
    }

    public querySelector(selector: string): MiniElement | null {
        return this.body.querySelector(selector);
    }

    public querySelectorAll(selector: string): MiniElement[] {
        return this.body.querySelectorAll(selector);
    }

    public addEventListener(): void {
        // Sans effet pour le test unitaire
    }
}

function parseMiniHtml(html: string, doc: MiniDocument): MiniElement[] {
    const root = new MiniElement("body", doc);
    const stack: MiniElement[] = [root];
    const tokenRegex = /<\/([a-z0-9]+)\s*>|<([a-z0-9]+)([^>]*)>|([^<]+)/gi;
    let m: RegExpExecArray | null;

    while ((m = tokenRegex.exec(html)) !== null) {
        if (m[1]) {
            if (stack.length > 1) stack.pop();
        } else if (m[2]) {
            const el = new MiniElement(m[2], doc);
            const attrStr = m[3] ?? "";
            const attrRegex = /([a-z0-9:-]+)(?:="([^"]*)")?/gi;
            let am: RegExpExecArray | null;
            while ((am = attrRegex.exec(attrStr)) !== null) {
                if (am[1]) el.setAttribute(am[1], am[2] ?? "");
            }
            stack[stack.length - 1].appendChild(el);
            if (!/\/>$/.test(m[0]) && !["img", "input", "br", "hr"].includes(m[2].toLowerCase())) {
                stack.push(el);
            }
        } else if (m[4]) {
            const cleaned = m[4].trim();
            if (cleaned) {
                stack[stack.length - 1].textContent += cleaned;
            }
        }
    }
    return root.children;
}

class MemoryPrefs implements IPreferencesStockage {
    private readonly map = new Map<string, string>();
    public lireTexte(cle: string): string | null { return this.map.get(cle) ?? null; }
    public ecrireTexte(cle: string, valeur: string): void { this.map.set(cle, valeur); }
    public lireJson<T>(cle: string): T | null {
        const raw = this.map.get(cle);
        return raw ? (JSON.parse(raw) as T) : null;
    }
    public ecrireJson(cle: string, valeur: unknown): void { this.map.set(cle, JSON.stringify(valeur)); }
    public lireSession(cle: string): string | null { return this.map.get(cle) ?? null; }
    public ecrireSession(cle: string, valeur: string): void { this.map.set(cle, valeur); }
}

test("setHtmlContent : adopte les nœuds dans le document cible via importNode (#14)", (t) => {
    const prevDOMParser = (globalThis as Record<string, unknown>).DOMParser;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    t.after(() => {
        (globalThis as Record<string, unknown>).DOMParser = prevDOMParser;
        (globalThis as Record<string, unknown>).document = prevDocument;
    });

    const targetDoc = new MiniDocument();
    const foreignDoc = new MiniDocument();
    const target = targetDoc.createElement("div");

    (globalThis as Record<string, unknown>).document = targetDoc;
    (globalThis as Record<string, unknown>).DOMParser = class {
        public parseFromString(html: string) {
            const parsedDoc = new MiniDocument();
            parsedDoc.body.replaceChildren(...parseMiniHtml(html, foreignDoc));
            return parsedDoc;
        }
    };

    setHtmlContent(target as unknown as HTMLElement, '<button id="btn">Max</button>');
    assert.ok(targetDoc.importNodeCalls >= 1);
    assert.equal(target.children[0]?.id, "btn");
    assert.equal(target.children[0]?.ownerDocument, targetDoc);
});

test("OgeShell : conserve les boutons Max/Origin/Basic intacts lors du passage au mode clair (#14)", (t) => {
    const g = globalThis as Record<string, unknown>;
    const prevDocument = g.document;
    const prevWindow = g.window;
    const prevDOMParser = g.DOMParser;
    const prevLocalStorage = g.localStorage;

    t.after(() => {
        g.document = prevDocument;
        g.window = prevWindow;
        g.DOMParser = prevDOMParser;
        g.localStorage = prevLocalStorage;
    });

    const doc = new MiniDocument();
    const storageMap = new Map<string, string>();
    g.document = doc;
    g.window = {
        location: {pathname: "/oge/stylesheets/etu/bilanEtu.xhtml", href: "https://example.local/oge/stylesheets/etu/bilanEtu.xhtml"},
        setTimeout: () => 0
    };
    g.localStorage = {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => { storageMap.set(k, v); }
    };
    g.DOMParser = class {
        public parseFromString(html: string) {
            const parsedDoc = new MiniDocument();
            parsedDoc.body.replaceChildren(...parseMiniHtml(html, parsedDoc));
            return parsedDoc;
        }
    };

    const fakeStore = {
        onChange: () => () => {},
        computeJourney: () => ({slots: [], comps: [], years: [], overall: [], promo: []}),
        Tabs: [],
        ActiveIndex: 0,
        IsSyncing: false,
        CachedSemesters: {},
        hasFullDetails: () => true,
        syncSilently: async () => {}
    } as unknown as SemesterStore;

    OgeTheme.setPreference("dark");
    const shell = new OgeShell(fakeStore, new MemoryPrefs());

    let clickedMode = "";
    shell.setRightControls(`
        <div class="oge-header-view-selector">
            <button id="oge-view-btn-max" class="oge-header-view-btn is-active" type="button">Max</button>
            <button id="oge-view-btn-raw" class="oge-header-view-btn" type="button">Origin</button>
            <button id="oge-view-btn-basic" class="oge-header-view-btn" type="button">Basic</button>
        </div>
    `, (container) => {
        const bMax = container.querySelector("#oge-view-btn-max") as unknown as MiniElement | null;
        const bRaw = container.querySelector("#oge-view-btn-raw") as unknown as MiniElement | null;
        const bBasic = container.querySelector("#oge-view-btn-basic") as unknown as MiniElement | null;
        if (bMax) bMax.onclick = () => { clickedMode = "max"; };
        if (bRaw) bRaw.onclick = () => { clickedMode = "raw"; };
        if (bBasic) bBasic.onclick = () => { clickedMode = "basic"; };
    });

    let clickedSem = -1;
    shell.setSemesterControls(`
        <div class="oge-header-view-selector oge-header-semester-selector" role="tablist">
            <button id="oge-sem-btn-0" class="oge-header-view-btn is-active" type="button" data-action="switch-semester" data-tab-index="0">S3</button>
        </div>
    `, (container) => {
        const semBtn = container.querySelector("#oge-sem-btn-0") as unknown as MiniElement | null;
        if (semBtn) semBtn.onclick = () => { clickedSem = 0; };
    });

    const rightControlsBefore = doc.getElementById("oge-shell-right-controls");
    const semBtnBefore = doc.getElementById("oge-sem-btn-0");
    const btnMaxBefore = doc.getElementById("oge-view-btn-max");
    const btnRawBefore = doc.getElementById("oge-view-btn-raw");
    const btnBasicBefore = doc.getElementById("oge-view-btn-basic");
    assert.ok(rightControlsBefore);
    assert.ok(semBtnBefore);
    assert.ok(btnMaxBefore);
    assert.ok(btnRawBefore);
    assert.ok(btnBasicBefore);

    // Bascule vers le thème clair puis sombre puis clair
    OgeTheme.setPreference("light");
    assert.equal(doc.body.classList.contains("oge-theme-light"), true);
    assert.equal(doc.getElementById("oge-sem-btn-0"), semBtnBefore);
    assert.equal(doc.getElementById("oge-view-btn-max"), btnMaxBefore);
    assert.equal(doc.getElementById("oge-view-btn-raw"), btnRawBefore);
    assert.equal(doc.getElementById("oge-view-btn-basic"), btnBasicBefore);

    semBtnBefore?.onclick?.({stopPropagation: () => {}, target: semBtnBefore});
    assert.equal(clickedSem, 0);

    const themeBtns = doc.querySelectorAll("[data-oge-quick-theme]");
    assert.equal(themeBtns.length, 2);
    assert.equal(themeBtns[0].classList.contains("is-active"), true);
    assert.equal(themeBtns[0].getAttribute("aria-checked"), "true");
    assert.equal(themeBtns[1].classList.contains("is-active"), false);

    btnBasicBefore?.onclick?.({stopPropagation: () => {}, target: btnBasicBefore});
    assert.equal(clickedMode, "basic");

    OgeTheme.setPreference("dark");
    OgeTheme.setPreference("light");
    assert.equal(doc.getElementById("oge-view-btn-max"), btnMaxBefore);
    assert.equal(doc.getElementById("oge-view-btn-raw"), btnRawBefore);
    assert.equal(doc.getElementById("oge-view-btn-basic"), btnBasicBefore);
});
