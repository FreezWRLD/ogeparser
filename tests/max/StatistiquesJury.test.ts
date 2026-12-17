import test from "node:test";
import assert from "node:assert/strict";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";
import {ParseurBilanHtml, StoredSemester} from "../../src/versions/max/services/ParseurBilanHtml";
import {AnalyseurStatistiquesJury} from "../../src/versions/max/services/StatistiquesJury";

class FakeClassList {
    private readonly classes: Set<string>;

    public constructor(className: string = "") {
        this.classes = new Set(className.split(/\s+/).filter(Boolean));
    }

    public contains(cls: string): boolean {
        return this.classes.has(cls);
    }
}

class FakeNode {
    public readonly tagName: string;
    public readonly classList: FakeClassList;
    public readonly parentElement: FakeNode | null = null;
    public readonly childNodes: Array<FakeNode | {textContent: string}> = [];
    public readonly children: FakeNode[] = [];
    private readonly attributes = new Map<string, string>();
    private ownText: string = "";

    public constructor(
        tag: string,
        opts: {
            className?: string;
            text?: string;
            attrs?: Record<string, string>;
            children?: Array<FakeNode | string>;
        } = {}
    ) {
        this.tagName = tag.toUpperCase();
        this.classList = new FakeClassList(opts.className);
        if (opts.attrs) {
            Object.entries(opts.attrs).forEach(([k, v]) => this.attributes.set(k, v));
        }
        if (opts.text) {
            this.ownText = opts.text;
            this.childNodes.push({textContent: opts.text});
        }
        if (opts.children) {
            for (const c of opts.children) {
                if (typeof c === "string") {
                    this.childNodes.push({textContent: c});
                } else {
                    (c as {parentElement: FakeNode | null}).parentElement = this;
                    this.children.push(c);
                    this.childNodes.push(c);
                }
            }
        }
    }

    public get childElementCount(): number {
        return this.children.length;
    }

    public get textContent(): string {
        if (this.childNodes.length === 0) return this.ownText;
        return this.childNodes.map(n => ("textContent" in n ? n.textContent : "")).join("");
    }

    public hasAttribute(name: string): boolean {
        return this.attributes.has(name);
    }

    public getAttribute(name: string): string | null {
        return this.attributes.get(name) ?? null;
    }

    public closest(selector: string): FakeNode | null {
        let cur: FakeNode | null = this;
        while (cur) {
            if (cur.matchesSimpleSelector(selector.trim())) return cur;
            cur = cur.parentElement;
        }
        return null;
    }

    public matchesSimpleSelector(part: string): boolean {
        const notMatches: string[] = [];
        const base = part.replace(/:not\(([^)]+)\)/g, (_, inner: string) => {
            notMatches.push(inner.trim());
            return "";
        }).trim();

        for (const excl of notMatches) {
            for (const sub of excl.split(",").map(s => s.trim()).filter(Boolean)) {
                if (this.matchesComplexChain(sub)) return false;
            }
        }
        if (!base) return true;

        const pseudos = base.match(/:[a-z-]+(?:\([^)]*\))?/g) ?? [];
        const core = base.replace(/:[a-z-]+(?:\([^)]*\))?/g, "");
        const dotParts = core.split(".");
        const tag = dotParts[0]?.toUpperCase();
        if (tag && tag !== "*" && this.tagName !== tag) return false;
        for (const cls of dotParts.slice(1)) {
            if (cls && !this.classList.contains(cls)) return false;
        }
        const siblings = this.parentElement?.children ?? [];
        const idx = siblings.indexOf(this);
        for (const pseudo of pseudos) {
            if (pseudo === ":first-child" && idx !== 0) return false;
            if (pseudo === ":last-child" && idx !== siblings.length - 1) return false;
            const nth = pseudo.match(/^:nth-child\((\d+)\)$/);
            if (nth && idx !== parseInt(nth[1], 10) - 1) return false;
        }
        return true;
    }

    public matchesComplexChain(selector: string): boolean {
        const tokens = selector.replace(/\s*([>~])\s*/g, " $1 ").trim().split(/\s+/);
        const matchAt = (node: FakeNode, tokenIdx: number): boolean => {
            if (!node.matchesSimpleSelector(tokens[tokenIdx])) return false;
            if (tokenIdx === 0) return true;
            const op = tokens[tokenIdx - 1];
            if (op === ">") {
                return node.parentElement ? matchAt(node.parentElement, tokenIdx - 2) : false;
            }
            if (op === "~") {
                const siblings = node.parentElement?.children ?? [];
                const pos = siblings.indexOf(node);
                for (let i = pos - 1; i >= 0; i--) {
                    if (matchAt(siblings[i], tokenIdx - 2)) return true;
                }
                return false;
            }
            let p = node.parentElement;
            while (p) {
                if (matchAt(p, tokenIdx - 1)) return true;
                p = p.parentElement;
            }
            return false;
        };
        return matchAt(this, tokens.length - 1);
    }

    public querySelectorAll(selector: string): FakeNode[] {
        const groups = selector.split(",").map(s => s.trim()).filter(Boolean);
        const found: FakeNode[] = [];
        const walk = (el: FakeNode): void => {
            for (const child of el.children) {
                if (groups.some(g => child.matchesComplexChain(g))) {
                    found.push(child);
                }
                walk(child);
            }
        };
        walk(this);
        return found;
    }

    public querySelector(selector: string): FakeNode | null {
        return this.querySelectorAll(selector)[0] ?? null;
    }
}

function el(
    tag: string,
    opts?: {
        className?: string;
        text?: string;
        attrs?: Record<string, string>;
        children?: Array<FakeNode | string>;
    }
): FakeNode {
    return new FakeNode(tag, opts);
}

test("AnalyseurStatistiquesJury : lit l'ordre des colonnes et parse les rangs/tonalités", () => {
    const analyseur = new AnalyseurStatistiquesJury();

    const enteteStandard = [
        el("td", {children: [el("div", {text: "Vous"}), "10.09 *"]}),
        el("td", {children: [el("div", {text: "Promo"}), "9.73"]}),
        el("td", {children: [el("div", {text: "Mini"}), "0.00"]}),
        el("td", {children: [el("div", {text: "Maxi"}), "15.33"]}),
        el("td", {children: [el("div", {text: "Rang"}), ""]})
    ];
    assert.deepEqual(
        analyseur.lireOrdreColonnes(enteteStandard as unknown as Element[]),
        ["vous", "promo", "min", "max", "rang"]
    );

    const enteteReordonnee = [
        el("td", {children: [el("div", {text: "Rang"}), "12/84"]}),
        el("td", {attrs: {"data-oge-cell": "true"}, text: "Calcul"}),
        el("td", {children: [el("div", {text: "Max"}), "18.50"]}),
        el("td", {children: [el("div", {text: "Promo"}), "11.20"]}),
        el("td", {children: [el("div", {text: "Vous"}), "14.40"]})
    ];
    assert.deepEqual(
        analyseur.lireOrdreColonnes(enteteReordonnee as unknown as Element[]),
        ["rang", null, "max", "promo", "vous"]
    );

    assert.deepEqual(analyseur.parserRang(" 7 / 84 "), {position: 7, effectif: 84});
    assert.deepEqual(analyseur.parserRang("30/96"), {position: 30, effectif: 96});
    assert.equal(analyseur.parserRang(""), null);
    assert.equal(analyseur.parserRang("100/80"), null);
    assert.equal(analyseur.parserRang("0/80"), null);

    assert.equal(analyseur.calculerTonaliteRang({position: 7, effectif: 84}), "excellent");
    assert.equal(analyseur.calculerTonaliteRang({position: 30, effectif: 96}), "bon");
    assert.equal(analyseur.calculerTonaliteRang({position: 50, effectif: 84}), "moyen");
    assert.equal(analyseur.calculerTonaliteRang({position: 75, effectif: 84}), "faible");
    assert.equal(analyseur.calculerPercentileRang({position: 7, effectif: 84}), 9);
    assert.equal(analyseur.calculerPositionPourcent(15.5), 77.5);
    assert.equal(analyseur.calculerPositionPourcent(25), 100);
});

test("ParseurBilanHtml : extrait Vous, Promo, Mini, Maxi et Rang à tous les niveaux pour un semestre passé", () => {
    const tableUE = el("table", {
        children: [
            el("thead", {
                children: [
                    el("tr", {
                        children: [
                            el("td", {children: [el("div", {children: ["UE3.1 Réaliser", el("span", {text: " (5)"})]})]}),
                            el("td", {children: [el("div", {text: "Vous"}), "10.09 *"]}),
                            el("td", {children: [el("div", {text: "Promo"}), "9.73"]}),
                            el("td", {children: [el("div", {text: "Mini"}), "0.00"]}),
                            el("td", {children: [el("div", {text: "Maxi"}), "15.33"]}),
                            el("td", {children: [el("div", {text: "Rang"}), ""]})
                        ]
                    })
                ]
            }),
            el("tbody", {
                children: [
                    el("tr", {
                        className: "cell_BUT_RESSOURCE",
                        children: [
                            el("td", {children: [el("span", {children: ["Ressources ", el("span", {text: "(60)"})]})]}),
                            el("td", {text: "12.48"}),
                            el("td", {text: "9.99"}),
                            el("td", {text: "0.00"}),
                            el("td", {text: "17.43"}),
                            el("td", {text: "30/96"})
                        ]
                    }),
                    el("tr", {
                        children: [
                            el("td", {
                                children: [
                                    el("div", {children: [el("span", {text: "R3.01 Dev Web"}), el("span", {text: "(20)"})]}),
                                    el("div", {children: ["DS [", el("span", {text: "17.31"}), "/20]", el("sub", {text: "1"})]})
                                ]
                            }),
                            el("td", {text: "17.31"}),
                            el("td", {text: "12.50"}),
                            el("td", {text: "0.00"}),
                            el("td", {text: "17.94"}),
                            el("td", {text: "7/84"})
                        ]
                    }),
                    el("tr", {
                        children: [
                            el("td", {
                                children: [
                                    el("div", {children: [el("span", {text: "R3.02 Algo"}), el("span", {text: "(15)"})]}),
                                    el("div", {children: ["TP [", el("span", {text: "10.88"}), "/20]", el("sub", {text: "1"})]})
                                ]
                            }),
                            el("td", {text: "10.88"}),
                            el("td", {text: "11.03"}),
                            el("td", {text: "0.00"}),
                            el("td", {text: "16.88"}),
                            el("td", {text: "49/85"})
                        ]
                    }),
                    el("tr", {
                        className: "cell_BUT_SAE",
                        children: [
                            el("td", {children: [el("span", {children: ["SAÉ ", el("span", {text: "(40)"})]})]}),
                            el("td", {text: "11.60"}),
                            el("td", {text: "10.36"}),
                            el("td", {text: "0.00"}),
                            el("td", {text: "18.50"}),
                            el("td", {text: "31/84"})
                        ]
                    }),
                    el("tr", {
                        children: [
                            el("td", {
                                children: [
                                    el("div", {children: [el("span", {text: "S3.01 App"}), el("span", {text: "(40)"})]}),
                                    el("div", {children: ["Livrable [", el("span", {text: "11.60"}), "/20]", el("sub", {text: "1"})]})
                                ]
                            }),
                            el("td", {text: "11.60"}),
                            el("td", {text: "10.36"}),
                            el("td", {text: "0.00"}),
                            el("td", {text: "18.50"}),
                            el("td", {text: "31/84"})
                        ]
                    })
                ]
            })
        ]
    });

    const formEl = el("form", {children: [tableUE]}) as unknown as ParentNode;
    const parseur = new ParseurBilanHtml(new StrategieCalculPolesBUT());
    const stored = parseur.parserFormulaireBilan(formEl, {
        index: 0,
        title: "2025/2026-INFO-BUT-2-Semestre 3",
        year: "2025–2026",
        semester: 3,
        active: true
    });

    assert.equal(stored.state, "final");
    assert.equal(stored.ues[0].value, 10.09);
    assert.equal(stored.ues[0].promo, 9.73);
    assert.deepEqual(stored.ues[0].statsJury, {
        vous: 10.09,
        promo: 9.73,
        min: 0,
        max: 15.33,
        rang: null,
        estAjustee: true
    });
    assert.deepEqual(stored.ues[0].statsPoleCC, {
        vous: 12.48,
        promo: 9.99,
        min: 0,
        max: 17.43,
        rang: {position: 30, effectif: 96},
        estAjustee: undefined
    });
    assert.deepEqual(stored.ues[0].statsPoleSAE, {
        vous: 11.6,
        promo: 10.36,
        min: 0,
        max: 18.5,
        rang: {position: 31, effectif: 84},
        estAjustee: undefined
    });
    assert.deepEqual(stored.ues[0].resources[0].statsJury, {
        vous: 17.31,
        promo: 12.5,
        min: 0,
        max: 17.94,
        rang: {position: 7, effectif: 84},
        estAjustee: undefined
    });
    assert.deepEqual(stored.ues[0].resources[1].statsJury?.rang, {position: 49, effectif: 85});
    assert.equal(Number.isNaN(stored.average ?? 0), false);
});

test("AnalyseurStatistiquesJury.construireSyntheseSemestre : ignore les semestres en cours et agrège les semestres passés", () => {
    const analyseur = new AnalyseurStatistiquesJury();

    const enCours: StoredSemester = {
        key: "Semestre 3",
        semester: 3,
        year: "2026–2027",
        state: "ongoing",
        juryDate: "5 Mars 2027",
        ues: [
            {
                code: "UE3.1",
                sem: 3,
                comp: 1,
                name: "UE3.1 Réaliser",
                short: "Réaliser",
                coef: 1,
                poleCCCoeff: 60,
                poleSAECoeff: 40,
                saeIndex: 1,
                value: 14,
                promo: null,
                statsJury: {vous: 14, promo: null, min: null, max: null, rang: null},
                resources: []
            }
        ],
        average: 14,
        promo: null,
        validated: 1,
        total: 1,
        notesCount: 2,
        fetchedAt: "2026-12-17T00:00:00.000Z"
    };
    assert.equal(analyseur.construireSyntheseSemestre(enCours), null);

    // Ressource partagée entre UE3.1 et UE3.2 : dédupliquée lors du calcul du rang moyen matière
    const finalSem: StoredSemester = {
        key: "Semestre 2",
        semester: 2,
        year: "2025–2026",
        state: "final",
        juryDate: null,
        ues: [
            {
                code: "UE2.1",
                sem: 2,
                comp: 1,
                name: "UE2.1 Réaliser",
                short: "Réaliser",
                coef: 2,
                poleCCCoeff: 60,
                poleSAECoeff: 40,
                saeIndex: 2,
                value: 10.09,
                promo: 9.73,
                statsJury: {vous: 10.09, promo: 9.73, min: 0, max: 15.33, rang: null, estAjustee: true},
                statsPoleCC: {vous: 12.48, promo: 9.99, min: 0, max: 17.43, rang: {position: 30, effectif: 96}},
                statsPoleSAE: {vous: 11.6, promo: 10.36, min: 0, max: 18.5, rang: {position: 31, effectif: 84}},
                resources: [
                    {
                        name: "R2.01 Dev (20)",
                        coef: 20,
                        isSae: false,
                        sections: [],
                        statsJury: {vous: 17.31, promo: 12.5, min: 0, max: 17.94, rang: {position: 7, effectif: 84}}
                    },
                    {
                        name: "R2.02 Algo (15)",
                        coef: 15,
                        isSae: false,
                        sections: [],
                        statsJury: {vous: 10.88, promo: 11.03, min: 0, max: 16.88, rang: {position: 49, effectif: 85}}
                    }
                ]
            },
            {
                code: "UE2.2",
                sem: 2,
                comp: 2,
                name: "UE2.2 Optimiser",
                short: "Optimiser",
                coef: 1,
                poleCCCoeff: 60,
                poleSAECoeff: 40,
                saeIndex: 1,
                value: 13.09,
                promo: 10.73,
                statsJury: {vous: 13.09, promo: 10.73, min: 1.5, max: 16.83, rang: null},
                resources: [
                    {
                        name: "R2.01 Dev (20)",
                        coef: 20,
                        isSae: false,
                        sections: [],
                        statsJury: {vous: 17.31, promo: 12.5, min: 0, max: 17.94, rang: {position: 7, effectif: 84}}
                    }
                ]
            }
        ],
        average: 11.09,
        promo: 10.06,
        validated: 2,
        total: 2,
        notesCount: 4,
        fetchedAt: "2026-06-30T00:00:00.000Z"
    };

    const synth = analyseur.construireSyntheseSemestre(finalSem);
    assert.ok(synth !== null);
    assert.equal(synth.moyenneEtudiant, 11.09);
    assert.equal(synth.moyennePromo, 10.06);
    assert.equal(synth.ecartPromo, 1.03);
    assert.equal(synth.minPromo, 0.5);
    assert.equal(synth.maxPromo, 15.83);
    assert.equal(synth.aAjustementJury, true);
    assert.deepEqual(synth.meilleurRang, {position: 7, effectif: 84});
    assert.deepEqual(synth.rangResume, {
        rang: {position: 28, effectif: 85},
        source: "matieres",
        nombreElements: 2
    });
});
