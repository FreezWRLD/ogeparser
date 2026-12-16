import test from "node:test";
import assert from "node:assert/strict";
import {SemesterFactory} from "../../src/core/model/factories/SemesterFactory";
import {GradeParser} from "../../src/core/model/parsing/GradeParser";
import {ViewParser} from "../../src/core/model/parsing/ViewParser";
import {StrategieCalculPolesBUT} from "../../src/core/model/strategies/StrategieCalculPolesBUT";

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
    private ownText: string = "";

    public constructor(
        tag: string,
        opts: {className?: string; text?: string; children?: Array<FakeNode | string>} = {}
    ) {
        this.tagName = tag.toUpperCase();
        this.classList = new FakeClassList(opts.className);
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
        const tokens = selector
            .replace(/\s*([>~])\s*/g, " $1 ")
            .trim()
            .split(/\s+/);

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
    optsOrChildren?: {className?: string; text?: string; children?: Array<FakeNode | string>} | Array<FakeNode | string>,
    maybeChildren?: Array<FakeNode | string>
): FakeNode {
    if (Array.isArray(optsOrChildren)) {
        return new FakeNode(tag, {children: optsOrChildren});
    }
    return new FakeNode(tag, {
        ...optsOrChildren,
        children: maybeChildren ?? optsOrChildren?.children
    });
}

test("GradeParser & SemesterFactory : calcule la moyenne SAÉ même avec span inséré avant le coeff et note programmée (#12, #13)", () => {
    const doc = el("div", [
        el("table", [
            el("thead", [
                el("tr", [
                    el("td", [
                        el("div", [
                            "UE 3.1 Réaliser ",
                            el("span", {text: "(10)"})
                        ])
                    ])
                ])
            ]),
            el("tbody", [
                el("tr", {className: "cell_BUT_RESSOURCE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle Ressources (60.0)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "R3.01 Développement web"}),
                            el("span", {text: "(30.0)"})
                        ]),
                        el("div", [
                            "TP [ 14.00/20 (1.0) ] ",
                            el("sub", {text: "(2.0)"})
                        ])
                    ])
                ]),
                el("tr", {className: "cell_BUT_SAE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle SAÉ (40.0)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "S3.01 Développement d'une application"}),
                            el("span", {className: "badge-prog", text: "(note programmée)"}),
                            el("span", {text: "(20.0)"})
                        ]),
                        el("div", [
                            "Sprint 1 [ 16.00/20 (1.0)  Visible le 15/12/2026 (2.0) ] ",
                            el("sub", {text: "(3.0)"}),
                            el("span", {text: "Programmée"})
                        ])
                    ])
                ])
            ])
        ])
    ]);

    const parser = new GradeParser(doc as unknown as ParentNode);
    const factory = new SemesterFactory(parser, new StrategieCalculPolesBUT());
    const semestre = factory.GetSemester();

    assert.equal(semestre.UEList.length, 1);
    const ue = semestre.UEList[0];
    assert.equal(ue.SAEIndex, 1);
    assert.equal(ue.SAERessources.length, 1);
    assert.equal(ue.SAERessources[0].Coefficient, 20);
    assert.notEqual(ue.GlobalSAEAverage, null);
    assert.ok(Math.abs((ue.GlobalSAEAverage ?? 0) - 16) < 1e-6);
    assert.ok(Math.abs((ue.GlobalCCAverage ?? 0) - 14) < 1e-6);
    assert.ok(Math.abs((ue.Average ?? 0) - 14.8) < 1e-6);
});

test("GradeParser : préserve le coefficient 0 explicite d'une ressource neutralisée et gère les sections sans <sub> (#12)", () => {
    const doc = el("div", [
        el("table", [
            el("thead", [
                el("tr", [el("td", [el("div", ["UE 3.2 Optimiser ", el("span", {text: "(10)"})])])])
            ]),
            el("tbody", [
                el("tr", {className: "cell_BUT_RESSOURCE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle Ressources (60)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "R3.02 Neutralisée"}),
                            el("span", {text: "(0)"})
                        ]),
                        el("div", [
                            "Contrôle [ 18.00/20 ] ",
                            el("sub", {text: "(1.0)"})
                        ])
                    ])
                ])
            ]),
            el("tbody", [
                el("tr", {className: "cell_BUT_SAE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle SAÉ (40)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "S3.02 Optimisation [Projet]"}),
                            el("span", {text: "(25.0)"})
                        ]),
                        el("div", [
                            el("div", ["Soutenance [ 15.00/20 ] (2.0)"])
                        ])
                    ])
                ])
            ])
        ])
    ]);

    const gradeParser = new GradeParser(doc as unknown as ParentNode);
    const viewParser = new ViewParser(doc as unknown as ParentNode);

    assert.equal(gradeParser.RessourceCount(0), 2);
    assert.equal(gradeParser.RessourceCoefficient(0, 0), 0);
    assert.equal(gradeParser.RessourceCoefficient(0, 1), 25);
    assert.equal(gradeParser.SaeIndex(0), 1);
    assert.equal(gradeParser.SectionCount(0, 1), 1);
    assert.equal(gradeParser.SectionCoefficient(0, 1, 0), 2);
    assert.deepEqual(gradeParser.GetGrades(0, 1, 0), [{grade: 15, coefficient: 1}]);

    assert.equal(viewParser.GetCCGradeElements(0).length, 1);
    assert.equal(viewParser.GetSAEGradeElements(0).length, 1);

    const ue = new SemesterFactory(gradeParser, new StrategieCalculPolesBUT()).GetSemester().UEList[0];
    assert.equal(ue.CCRessources[0].Coefficient, 0);
    assert.equal(ue.GlobalCCAverage, null);
    assert.ok(Math.abs((ue.GlobalSAEAverage ?? 0) - 15) < 1e-6);
});

test("Parser : extrait encore les SAÉ quand l'en-tête .cell_BUT_RESSOURCE est absent (#12)", () => {
    const doc = el("div", [
        el("table", [
            el("thead", [
                el("tr", [el("td", [el("div", ["UE 3.6 Collaborer ", el("span", {text: "(10)"})])])])
            ]),
            el("tbody", [
                el("tr", {className: "cell_BUT_SAE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle SAÉ (100)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [el("span", {text: "SAÉ Portfolio"}), el("span", {text: "(10.0)"})]),
                        el("div", ["Bilan [ 17.50/20 ] ", el("sub", {text: "(1.0)"})])
                    ])
                ])
            ])
        ])
    ]);

    const parser = new GradeParser(doc as unknown as ParentNode);
    assert.equal(parser.RessourceCount(0), 1);
    assert.equal(parser.SaeIndex(0), 0);
    const ue = new SemesterFactory(parser, new StrategieCalculPolesBUT()).GetSemester().UEList[0];
    assert.ok(Math.abs((ue.GlobalSAEAverage ?? 0) - 17.5) < 1e-6);
});

test("GradeParser : ignore les <span> de notes dans les sections lors de l'extraction du coefficient ressource/SAÉ", () => {
    const doc = el("div", [
        el("table", [
            el("thead", [
                el("tr", [el("td", [el("div", ["UE 3.4 Gérer ", el("span", {text: "(10)"})])])])
            ]),
            el("tbody", [
                el("tr", {className: "cell_BUT_RESSOURCE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle Ressources (60.0)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "R3.01 - Développement Web"}),
                            el("span", {text: "(15.0)"})
                        ]),
                        el("div", ["TD [ ", el("span", {text: "9.25"}), "/20.0 (1.0) ] ", el("sub", {text: "(1.0)"})]),
                        el("div", ["TP [ ", el("span", {text: "17.00"}), "/20.0 (0.5) ", el("span", {text: "18.50"}), "/20.0 (0.5) ] ", el("sub", {text: "(1.0)"})])
                    ])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "R3.07 - SQL"}),
                            el("span", {text: "(15.0)"})
                        ]),
                        el("div", ["TD1 [ ", el("span", {text: "18.00"}), "/20.0 (1.0) ] ", el("sub", {text: "(1.0)"})]),
                        el("div", ["TD2 [ ", el("span", {text: "0.00"}), "/20.0 (1.0) ] ", el("sub", {text: "(1.0)"})])
                    ])
                ]),
                el("tr", {className: "cell_BUT_SAE"}, [
                    el("td", [el("span", [el("span", {text: "Pôle SAÉ (40.0)"})])])
                ]),
                el("tr", [
                    el("td", [
                        el("div", [
                            el("span", {text: "S3.1 - Développement d'une application"}),
                            el("span", {text: "(40.0)"})
                        ]),
                        el("div", ["Sprint 0 [ ", el("span", {text: "12.80"}), "/20.0 (1.0) ] ", el("sub", {text: "(1.0)"})]),
                        el("div", ["Sprint 1 [ ", el("span", {text: "10.73"}), "/20.0 (2.0) ] ", el("sub", {text: "(2.0)"})]),
                        el("div", ["Sprint 2 [ ", el("span", {text: "5.80"}), "/20.0 (3.0) ] ", el("sub", {text: "(3.0)"})])
                    ])
                ])
            ])
        ])
    ]);

    const parser = new GradeParser(doc as unknown as ParentNode);
    assert.equal(parser.RessourceCoefficient(0, 0), 15);
    assert.equal(parser.RessourceCoefficient(0, 1), 15);
    assert.equal(parser.RessourceCoefficient(0, 2), 40);

    const ue = new SemesterFactory(parser, new StrategieCalculPolesBUT()).GetSemester().UEList[0];
    assert.ok(Math.abs((ue.GlobalCCAverage ?? 0) - 11.25) < 1e-6);
    assert.ok(Math.abs((ue.GlobalSAEAverage ?? 0) - 8.61) < 1e-6);
    assert.ok(Math.abs((ue.Average ?? 0) - (11.25 * 0.6 + 8.61 * 0.4)) < 1e-6);
});
