/**
 * Client réseau JSF/PrimeFaces pour la récupération silencieuse des onglets OGE.
 * Isole les appels `fetch` et le décodage des réponses `partial/ajax` (principe S).
 */
export class ClientAjaxOge {
    private readonly endpoint: string;

    /**
     * Initialise le client réseau OGE.
     *
     * @param endpoint Point d'entrée serveur de la page bilan OGE.
     */
    public constructor(endpoint: string = "/oge/stylesheets/etu/bilanEtu.xhtml") {
        this.endpoint = endpoint;
    }

    /**
     * Télécharge la page de bilan initiale et en extrait le formulaire principal ainsi que son `ViewState`.
     */
    public async chargerFormulaireInitial(): Promise<{formRoot: ParentNode; viewState: string | null} | null> {
        const res = await fetch(this.endpoint, {credentials: "same-origin"});
        if (!res.ok) {
            return null;
        }
        const html = await res.text();
        if (!html.includes("mainBilanForm")) {
            return null;
        }
        const doc = new DOMParser().parseFromString(html, "text/html");
        const formRoot = doc.getElementById("mainBilanForm");
        if (!formRoot) {
            return null;
        }
        const viewState = (doc.querySelector('input[name="javax.faces.ViewState"]') as HTMLInputElement | null)?.value ?? null;
        return {formRoot, viewState};
    }

    /**
     * Charge un onglet spécifique du bilan via une requête JSF `partial/ajax`.
     *
     * @param tabMenuId Identifiant PrimeFaces du menu d'onglets.
     * @param tabIdx Index de l'onglet cible.
     * @param viewState Jeton `javax.faces.ViewState` courant.
     */
    public async chargerOnglet(
        tabMenuId: string,
        tabIdx: number,
        viewState: string
    ): Promise<{fragDoc: Document; nextViewState: string | null} | null> {
        const params = new URLSearchParams();
        params.set("javax.faces.partial.ajax", "true");
        params.set("javax.faces.source", tabMenuId);
        params.set("javax.faces.partial.execute", tabMenuId);
        params.set("javax.faces.partial.render", "mainBilanForm");
        params.set("mainBilanForm_SUBMIT", "1");
        params.set("javax.faces.ViewState", viewState);
        params.set("i", String(tabIdx));
        params.set(`${tabMenuId}_menuid`, String(tabIdx));

        const resp = await fetch(this.endpoint, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
                "Faces-Request": "partial/ajax"
            },
            body: params.toString()
        });

        if (!resp.ok) {
            return null;
        }
        const xmlText = await resp.text();
        const xmlDoc = new DOMParser().parseFromString(xmlText, "text/xml");

        const nextViewState = xmlDoc
            .querySelector('update[id="javax.faces.ViewState"], update[id*="ViewState"]')
            ?.textContent
            ?.trim() ?? null;

        const mainUpdate = xmlDoc.querySelector('update[id="mainBilanForm"]')?.textContent;
        if (!mainUpdate) {
            return null;
        }

        const fragDoc = new DOMParser().parseFromString(mainUpdate, "text/html");
        return {fragDoc, nextViewState};
    }
}
